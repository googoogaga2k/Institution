import { useMemo } from 'react'
import { TimeSeriesChart } from './time-series-chart'
import type { ChartPoint, ChartSeries } from './time-series/model'

export function HistogramChart({
  data, label, height = 208, positiveColor = 'var(--positive)', negativeColor = 'var(--negative)',
  formatValue, formatAxisValue,
}: {
  data: readonly ChartPoint[]
  label: string
  height?: number
  positiveColor?: string
  negativeColor?: string
  formatValue?: (value: number) => string
  formatAxisValue?: (value: number) => string
}) {
  const series = useMemo<ChartSeries[]>(() => [
    { key: 'histogram', kind: 'histogram', label, color: positiveColor, negativeColor, values: data.map(point => point.value) },
  ], [data, label, negativeColor, positiveColor])
  return <TimeSeriesChart points={data} series={series} label={label} height={height}
    formatValue={formatValue} formatAxisValue={formatAxisValue} />
}
