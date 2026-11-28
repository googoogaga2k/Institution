import { useMemo } from 'react'
import type { UTCTimestamp } from 'lightweight-charts'
import { TimeSeriesChart } from './time-series-chart'
import type { ChartPoint, ChartSeries } from './time-series/model'

export function Sparkline({
  data, labels, label, variant = 'line', connectGaps = false, color = 'var(--trend-area-line)',
  height = 32, strokeWidth = 1.5, interactive = false, formatValue = String, className,
}: {
  data: readonly (number | null)[]
  labels?: readonly string[]
  label: string
  variant?: 'line' | 'area'
  connectGaps?: boolean
  color?: string
  height?: number
  strokeWidth?: number
  interactive?: boolean
  formatValue?: (v: number) => string
  className?: string
}) {
  const points = useMemo<ChartPoint[]>(() => data.flatMap((value, index) => {
    if (connectGaps && (value == null || !Number.isFinite(value))) return []
    const caption = labels?.[index]
    const date = caption && /^\d{4}-\d{2}-\d{2}$/.test(caption)
    return [{ time: date ? caption : (index + 1) as UTCTimestamp, value, label: caption ?? '第 ' + (index + 1) + ' 期' }]
  }), [data, labels, connectGaps])
  const series = useMemo<ChartSeries[]>(() => [{
    key: 'trend', label, kind: variant, color, lineWidth: strokeWidth < 1.5 ? 1 : 2, values: points.map(point => point.value),
  }], [label, variant, color, strokeWidth, points])
  return <TimeSeriesChart compact summary interactive={interactive} points={points} series={series}
    label={label} height={height} formatValue={formatValue} className={className}/>
}
