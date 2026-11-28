import { useMemo } from 'react'
import { num, pct } from '@/lib/format'
import type { FundChartMode } from '@/lib/fund-performance'
import { TimeSeriesChart } from './time-series-chart'
import type { ChartSeries } from './time-series/model'

export const FUND_CHART_MODES: { value: FundChartMode; label: string }[] = [
  { value: 'return', label: '区间收益' },
  { value: 'unit', label: '单位净值' },
  { value: 'accumulated', label: '累计净值' },
  { value: 'drawdown', label: '回撤' },
]

type FundPoint = { date: string; fund: number | null }
type Comparison = { key: string; name: string; data: readonly (number | null)[] }
const COMPARISON_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--muted-foreground)']
const NO_COMPARISONS: readonly Comparison[] = []
const formatNav = (value: number) => num(value, 4)

/** 输入已按基金净值日对齐的业绩和对照数据，可用于基金页或同类比较。 */
export function FundPerformanceChart({ mode, values, comparisons = NO_COMPARISONS, drawdownRange, period, height = 336 }: {
  mode: FundChartMode
  values: readonly FundPoint[]
  comparisons?: readonly Comparison[]
  drawdownRange?: { from: number; to: number }
  period?: string
  height?: number
}) {
  const label = FUND_CHART_MODES.find(item => item.value === mode)!.label
  const points = useMemo(() => values.map(point => ({ time: point.date, value: point.fund })), [values])
  const series = useMemo<ChartSeries[]>(() => [
    { key: 'fund', label: '本基金', kind: mode === 'drawdown' ? 'baseline' : 'area',
      color: 'var(--trend-area-line)', values: values.map(point => point.fund) },
    ...comparisons.map((line, index): ChartSeries => ({
      key: line.key, label: line.name, kind: 'line', color: COMPARISON_COLORS[index % COMPARISON_COLORS.length],
      dashed: true, values: line.data,
    })),
  ], [comparisons, mode, values])
  return <TimeSeriesChart points={points} series={series} label={label} height={height} zoom
    formatValue={mode === 'unit' || mode === 'accumulated' ? formatNav : pct}
    transitionKey={`${mode}:${period ?? ''}`} highlight={drawdownRange} />
}
