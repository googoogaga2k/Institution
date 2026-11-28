import type { BenchmarkLine } from '@/lib/product-api'

export const FUND_PERIODS = [
  { value: 'oneMonth', label: '近 1 月', months: 1 },
  { value: 'threeMonth', label: '近 3 月', months: 3 },
  { value: 'sixMonth', label: '近 6 月', months: 6 },
  { value: 'oneYear', label: '近 1 年', months: 12 },
] as const

export type FundPeriod = (typeof FUND_PERIODS)[number]['value']
export type FundChartMode = 'return' | 'unit' | 'accumulated' | 'drawdown'
export type NavPoint = { date: string; value: number }

function monthsBefore(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number)
  const endOfMonth = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, endOfMonth))).toISOString().slice(0, 10)
}

/** 区间以最新净值日为终点；首尾须有观测，历史不足时不标成完整区间。 */
export function fundPeriods(points: { date: string }[]) {
  if (points.length < 2) return []
  const first = points[0].date
  const last = points.at(-1)!.date
  return FUND_PERIODS.flatMap(period => {
    const cutoff = monthsBefore(last, period.months)
    if (first > cutoff) return []
    const start = points.findIndex(point => point.date >= cutoff)
    return start < points.length - 1 ? [{ ...period, start }] : []
  })
}

export function alignBenchmarks(points: { date: string }[], lines: BenchmarkLine[]) {
  if (points.length < 2) return []
  return lines.flatMap(line => {
    const byDate = new Map(line.points.flatMap(point =>
      point.v == null || point.v === '' ? [] : [[point.d, Number(point.v)] as const]))
    const base = byDate.get(points[0].date)
    if (base === undefined || !Number.isFinite(base) || base <= -1) return []

    let lastDate = points[0].date
    const data = points.map(point => {
      const value = byDate.get(point.date)
      if (value === undefined || !Number.isFinite(value) || value <= -1) return null
      lastDate = point.date
      return ((1 + value) / (1 + base) - 1) * 100
    })
    return lastDate === points[0].date ? [] : [{ key: line.key, name: line.name, data, lastDate }]
  })
}

export function alignPeerNav(dates: { date: string }[], points: NavPoint[]) {
  const byDate = new Map(points.map(point => [point.date, point.value]))
  const base = byDate.get(dates[0]?.date)
  if (base === undefined || base <= 0) return null
  let lastDate = dates[0].date
  const data = dates.map(({ date }) => {
    const value = byDate.get(date)
    if (value === undefined) return null
    lastDate = date
    return (value / base - 1) * 100
  })
  return lastDate === dates[0].date ? null : { data, lastDate }
}

export function fundDrawdown(series: { date: string; value: number | null }[]) {
  let peak = 0
  let peakDate = ''
  let worst = { pct: 0, from: '', to: '' }
  const points = series.flatMap(({ date, value }) => {
    if (value === null || value <= 0) return []
    if (value >= peak) {
      peak = value
      peakDate = date
    }
    const dd = (value / peak - 1) * 100
    if (dd < worst.pct) worst = { pct: dd, from: peakDate, to: date }
    return [{ date, dd }]
  })
  if (points.length < 2) return null
  const firstDate = points[0].date
  return { points, worst: { pct: worst.pct, from: worst.from || firstDate, to: worst.to || firstDate } }
}
