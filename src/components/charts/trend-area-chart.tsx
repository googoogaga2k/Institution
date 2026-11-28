import { useMemo } from 'react'
import { TimeSeriesChart } from './time-series-chart'
import { type ChartPoint, type ChartSeries } from './time-series/model'

export function TrendAreaChart({
  data, label, color = 'var(--trend-area-line)', formatValue, formatAxisValue, height, className,
  dashboard, compact = false, detail = false,
}: {
  data: readonly ChartPoint[]
  label: string
  color?: string
  formatValue?: (value: number) => string
  formatAxisValue?: (value: number) => string
  height?: number
  dashboard?: boolean
  compact?: boolean
  /** 使用基金详情的右轴、双向十字线和缩放交互。 */
  detail?: boolean
  className?: string
}) {
  const series = useMemo<ChartSeries[]>(() => [
    { key: 'area', kind: 'area', label, color, values: data.map(point => point.value) },
  ], [color, data, label])

  return <TimeSeriesChart points={data} series={series} label={label} compact={compact} summary={compact || !detail} zoom={detail} dashboard={dashboard}
    formatValue={formatValue} formatAxisValue={formatAxisValue} height={height ?? (compact ? 48 : undefined)} className={className} />
}
