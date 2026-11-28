import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CompositionChart, type CompositionChartSeries, CreatorFundFlow, FundFlowValue, type CashSide, type FundFlow, CreatorNavChart, type NavMark } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { FilterMenu } from '@/components/filter-menu'
import { MetricCard } from '@/components/metric-strip'
import { Button } from '@/components/ui/button'
import { TrendingUp } from 'lucide-react'
import { wan } from '@/data/market'
import { creatorApi, creatorKeys, type CreatorFeed, type Holding, type HoldingHistory, type Operation } from '@/lib/creator-api'
import { productQueries } from '@/lib/product-api'
import { INFLOW, OUTFLOW } from '@/lib/tone'
import { tradeYuan } from '@/lib/format'

const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-4)', 'var(--chart-5)', 'var(--destructive)', 'var(--secondary)']

function cashSide(row: Operation) {
  switch (row.type) {
    case 'buy':
    case 'plan': return 'buy'
    case 'sell': return 'sell'
    default: return null
  }
}

function summaryOf(rows: readonly Operation[]): { buy: CashSide; sell: CashSide } {
  const buy = { count: 0, cents: 0, complete: true }
  const sell = { count: 0, cents: 0, complete: true }
  for (const row of rows) {
    const side = cashSide(row)
    if (!side) continue
    const total = side === 'buy' ? buy : sell
    total.count++
    const amount = row.amount == null ? NaN : Number(row.amount)
    if (Number.isFinite(amount)) total.cents += Math.round(amount * 100)
    else total.complete = false
  }
  return {
    buy: { count: buy.count, amount: buy.count && buy.complete ? buy.cents / 100 : null },
    sell: { count: sell.count, amount: sell.count && sell.complete ? sell.cents / 100 : null },
  }
}

function groupFundFlows(rows: readonly Operation[]): FundFlow[] {
  const groups = new Map<string, Operation[]>()
  for (const row of rows) {
    if (!cashSide(row)) continue
    const key = row.fundCode || `name:${row.fundName?.trim() ?? ''}`
    const group = groups.get(key)
    if (group) group.push(row)
    else groups.set(key, [row])
  }
  return [...groups].map(([id, items]) => {
    const first = items[0]
    return {
      id, code: first.fundCode, name: first.fundName || first.fundCode || '未关联基金',
      ...summaryOf(items),
    }
  }).sort((a, b) =>
    (b.buy.amount ?? 0) + (b.sell.amount ?? 0) - (a.buy.amount ?? 0) - (a.sell.amount ?? 0)
    || b.buy.count + b.sell.count - a.buy.count - a.sell.count)
}

export function CreatorNetMetric({ feed }: { feed?: CreatorFeed }) {
  const { buy, sell } = useMemo(() => summaryOf(feed?.rows ?? []), [feed])
  const complete = (!buy.count || buy.amount != null) && (!sell.count || sell.amount != null)
  const net = complete && buy.count + sell.count > 0
    ? (Math.round((buy.amount ?? 0) * 100) - Math.round((sell.amount ?? 0) * 100)) / 100
    : null
  const period = feed?.from && feed.through ? `${feed.from} 至 ${feed.through}` : null
  return (
    <MetricCard
      icon={<TrendingUp />}
      label="区间净买入"
      value={tradeYuan(net, true)}
      tone={net == null || net === 0 ? undefined : net > 0 ? INFLOW : OUTFLOW}
      note={period && (
        <span className="block whitespace-nowrap tabular" title={period} aria-label={period}>
          <span aria-hidden className="hidden @min-[10rem]:inline">{period}</span>
          <span aria-hidden className="@min-[10rem]:hidden">{feed?.from?.slice(5)} 至 {feed?.through?.slice(5)}</span>
        </span>
      )}
    />
  )
}

export function CreatorTrackingCharts({ creatorId, feed, holdings, preferred }: {
  creatorId: string
  feed?: CreatorFeed
  holdings: Holding[]
  preferred?: string
}) {
  const [selection, setSelection] = useState(preferred ?? '')
  const flows = useMemo(() => groupFundFlows(feed?.rows ?? []), [feed])
  const funds = new Map<string, string>()
  for (const row of [...holdings, ...(feed?.rows ?? [])]) {
    if (row.fundCode && (!funds.has(row.fundCode) || row.fundName)) funds.set(row.fundCode, row.fundName || row.fundCode)
  }
  const codes = [...funds.keys()].sort()
  const code = codes.includes(selection) ? selection : ''
  const nav = useQuery({ ...productQueries.nav(code, true), enabled: Boolean(code && feed?.from && feed.through) })
  const history = useQuery({
    queryKey: creatorKeys.holdingHistory(creatorId),
    queryFn: ({ signal }) => creatorApi.holdingHistory(creatorId, signal),
  })
  const intervals = history.data?.periods ?? []
  const composition = useMemo(() => holdingComposition(history.data?.periods ?? []), [history.data])

  const { points, marks, unmatched } = useMemo(() => {
    const points = (nav.data?.points ?? []).flatMap(point => {
      const value = Number(point.value)
      return point.date >= (feed?.from ?? '') && point.date <= (feed?.through ?? '') && Number.isFinite(value) && value > 0
        ? [{ date: point.date, value }] : []
    })
    const dates = new Set(points.map(point => point.date))
    const tradesByDay = new Map<string, { buy: number; sell: number }>()
    for (const row of feed?.rows ?? []) {
      const side = cashSide(row)
      if (row.fundCode !== code || !row.date || !side) continue
      const day = tradesByDay.get(row.date) ?? { buy: 0, sell: 0 }
      day[side]++
      tradesByDay.set(row.date, day)
    }
    const marks: NavMark[] = []
    const unmatched: { date: string; buy: number; sell: number }[] = []
    for (const [date, day] of tradesByDay) {
      if (!dates.has(date)) unmatched.push({ date, ...day })
      else {
        if (day.buy > 0) marks.push({ date, side: 'buy', count: day.buy })
        if (day.sell > 0) marks.push({ date, side: 'sell', count: day.sell })
      }
    }
    return { points, marks, unmatched }
  }, [nav.data, code, feed])
  const selectedFlow = flows.find(fund => fund.code === code)

  return (
    <>
      {feed?.from && feed.through && (
        <section className="border-b border-border pt-5 pb-3" aria-label={code ? '净值与操作' : '主要加减仓'}>
          <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex flex-wrap items-baseline gap-x-3 text-sm font-medium">
              {code ? '净值与操作' : '主要加减仓'}
              <span className="text-xs font-normal text-muted-foreground tabular">{feed.from} 至 {feed.through}</span>
            </h2>
            {codes.length > 0 && (
              <FilterMenu
                label="查看基金"
                value={code}
                defaultValue=""
                options={[{ label: '全部基金', value: '' }, ...codes.map(value => ({ label: `${funds.get(value)} · ${value}`, value }))]}
                onChange={setSelection}
              />
            )}
          </header>
          {code ? (
            <>
              {selectedFlow && (
                <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex gap-2">买入 <FundFlowValue side={selectedFlow.buy} direction="buy" /></span>
                  <span className="inline-flex gap-2">卖出 <FundFlowValue side={selectedFlow.sell} direction="sell" /></span>
                </p>
              )}
              {nav.isError ? (
                <p className="flex items-center gap-3 py-5 text-xs text-muted-foreground">
                  净值加载失败 <Button label="重试" size="sm" variant="secondary" onClick={() => void nav.refetch()} />
                </p>
              ) : nav.isPending ? <p className="py-5 text-xs text-muted-foreground">正在加载净值</p>
                : points.length > 0 ? <CreatorNavChart points={points} marks={marks} />
                  : <DataPlaceholder title="区间内暂无蚂蚁财富累计净值" />}
              {nav.isSuccess && unmatched.length > 0 && (
                <details open={points.length === 0 || undefined} className="mt-2 text-xs">
                  <summary className="cursor-pointer py-2 text-muted-foreground">未匹配净值的买卖日（{unmatched.length} 天）</summary>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border py-2 tabular">
                    {unmatched.map(day => (
                      <li key={day.date} className="flex flex-wrap items-baseline gap-x-2">
                        <time dateTime={day.date}>{day.date}</time>
                        {day.buy > 0 && <span className={INFLOW}>买入 {day.buy} 笔</span>}
                        {day.sell > 0 && <span className={OUTFLOW}>卖出 {day.sell} 笔</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          ) : flows.length > 0 ? (
            <CreatorFundFlow funds={flows} onSelect={setSelection} />
          ) : <DataPlaceholder title="区间内暂无已确认买卖" />}
        </section>
      )}
      {intervals.length > 1 && composition.length > 0 && (
        <section className="border-b border-border py-5" aria-label="持仓构成">
          <header className="mb-3 flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-sm font-medium">持仓构成</h2>
            <p className="text-xs text-muted-foreground">同一账号 · 已匹配持仓</p>
          </header>
          <CompositionChart
            view="bar"
            series={composition}
            periods={intervals.map(period => period.date)}
            label="持仓构成"
            labels={{ empty: '暂无持仓构成数据', noData: '暂无数据', inspect: '查看各期持仓构成',
              highlight: '突出显示 {name}', missingValue: '暂无数据', incomplete: '该期持仓构成数据不完整' }}
            formatValue={wan}
          />
        </section>
      )}
    </>
  )
}

function holdingComposition(periods: HoldingHistory['periods']): CompositionChartSeries[] {
  if (periods.length < 2) return []
  const names = new Map<string, string>()
  const positions = periods.map(period => {
    const amounts = new Map<string, number>()
    for (const row of period.positions) {
      names.set(row.code, row.name || row.code)
      amounts.set(row.code, (amounts.get(row.code) ?? 0) + Number(row.amount))
    }
    return amounts
  })
  const latest = positions.at(-1)!
  const ranked = [...names.keys()].sort((a, b) => (latest.get(b) ?? 0) - (latest.get(a) ?? 0))
  const top = ranked.slice(0, 5)
  const series = top.map((id, index) => ({
    id, name: names.get(id)!, color: COLORS[index],
    values: positions.map(day => day.get(id) ?? 0),
  }))
  if (ranked.length > top.length) {
    const remaining = ranked.slice(top.length)
    series.push({
      id: 'other', name: '其他', color: COLORS[5],
      values: positions.map(day => remaining.reduce((sum, id) => sum + (day.get(id) ?? 0), 0)),
    })
  }
  return series
}
