import { COMPARE_MAX } from '@/lib/compare'
import { alignPeerNav, fundDrawdown, fundPeriods, type FundPeriod, type NavPoint } from '@/lib/fund-performance'
import type { DossierCharts, EtfClose, NavSeries } from '@/lib/product-api'

export type ComparePeriod = FundPeriod | 'common' | 'yearToDate'
export type CompareChart = 'return' | 'drawdown' | 'sharpe'

export const SHARPE_MIN_DAYS = 15
export const SHARPE_TRADING_DAYS = 252

export function compareFundCodes(value: unknown): string[] {
  if (typeof value !== 'string' && typeof value !== 'number') return []
  return [...new Set(String(value).split(',').map(code => code.trim()).filter(code => /^\d{6}$/.test(code)))].slice(0, COMPARE_MAX)
}

export function compareNumber(amount: unknown) {
  if ((typeof amount !== 'string' && typeof amount !== 'number') || String(amount).trim() === '') return null
  const value = Number(amount)
  return Number.isFinite(value) ? value : null
}

function navPoints(points: NavSeries['points']): NavPoint[] {
  const days = new Map<string, number>()
  for (const point of points) {
    const value = compareNumber(point.value)
    if (value !== null && value > 0 && /^\d{4}-\d{2}-\d{2}$/.test(point.date)) days.set(point.date, value)
  }
  return [...days].sort(([left], [right]) => left.localeCompare(right)).map(([date, value]) => ({ date, value }))
}

export function etfClosePremium(quote: EtfClose, nav?: NavSeries): number | null {
  const close = compareNumber(quote.close)
  if (close === null || close <= 0 || !quote.date) return null
  const unit = compareNumber(nav?.points.find(point => point.date === quote.date)?.unitNav)
  return unit !== null && unit > 0 ? (close / unit - 1) * 100 : null
}

function annualizedSharpe(returns: number[]): number | null {
  if (returns.length < SHARPE_MIN_DAYS) return null
  // 无风险利率按 0% 计算。日收益均值除以样本标准差，再按交易日年化。
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length
  const variance = returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1)
  return variance > 1e-12 ? mean / Math.sqrt(variance) * Math.sqrt(SHARPE_TRADING_DAYS) : null
}

/** 首尾须是全部基金共同披露日。区间内保留各基金真实观测，包括中间缺失。 */
export function buildFundComparison(funds: readonly { code: string; nav?: NavSeries }[], requested?: ComparePeriod) {
  const series = funds.map(({ code, nav }) => ({ code, points: navPoints(nav?.points ?? []) }))
  if (series.length < 2 || series.some(fund => fund.points.length < 2)) return null
  const byDate = series.map(fund => new Map(fund.points.map(point => [point.date, point.value])))
  const common = series[0].points.filter(point => byDate.every(values => values.has(point.date)))
  if (common.length < 2) return null

  const yearStart = `${common.at(-1)!.date.slice(0, 4)}-01-01`
  const yearIndex = common.findIndex(point => point.date >= yearStart)
  const periods: { value: ComparePeriod; label: string; start: number }[] = [
    ...fundPeriods(common),
    ...(common[0].date <= yearStart && yearIndex >= 0 && yearIndex < common.length - 1
      ? [{ value: 'yearToDate' as const, label: '今年来', start: yearIndex }] : []),
    { value: 'common', label: '共同区间', start: 0 },
  ]
  const period = periods.find(option => option.value === requested) ?? periods[0]
  const from = common[period.start].date
  const through = common.at(-1)!.date
  const dates = [...new Set(series.flatMap(fund => fund.points.map(point => point.date)))]
    .filter(day => day >= from && day <= through).sort().map(date => ({ date }))

  const daily = funds.map(({ nav }) => new Map(nav?.points.flatMap(point => {
    const value = compareNumber(point.dailyPct)
    return value !== null && value > -100 ? [[point.date, value] as const] : []
  })))
  const sharpeDates = common.filter(({ date }) => daily.every(returns => returns.has(date)))
  const sharpe = periods.map(item => {
    const from = common[item.start].date
    const dates = sharpeDates.filter(point => point.date > from)
    return { label: item.label, days: dates.length,
      ratios: daily.map(returns => annualizedSharpe(dates.map(point => returns.get(point.date)!))) }
  })

  return {
    dates, periods, period: period.value, from, through, sharpe,
    funds: series.map((fund, index) => {
      const values = byDate[index]
      const returns = alignPeerNav(dates, fund.points)!.data
      const risk = fundDrawdown(dates.map(({ date }) => ({ date, value: values.get(date) ?? null })))!
      const byDrawdownDate = new Map(risk.points.map(point => [point.date, point.dd]))
      return { code: fund.code, returns, drawdowns: dates.map(({ date }) => byDrawdownDate.get(date) ?? null),
        periodReturns: periods.map(item => (values.get(through)! / values.get(common[item.start].date)! - 1) * 100),
        worst: risk.worst }
    }),
  }
}

type Stock = DossierCharts['stockHoldings'][number]

export function disclosedTopHoldings(rows: readonly Stock[]) {
  const report = rows.map(row => row.reportDate).filter((day): day is string => Boolean(day)).sort().at(-1)
  const holdings = rows.filter(row => (report ? row.reportDate === report : row.reportDate === null)
    && row.rankNo >= 1 && row.rankNo <= 10).sort((a, b) => a.rankNo - b.rankNo)
  return { report, holdings }
}

export function holdingKey(stock: Stock) {
  return stock.stockCode ? `${stock.marketCode ?? ''}:${stock.stockCode}` : `name:${stock.stockName}`
}
