import { tradeYuan } from '@/lib/format'
import { HistogramChart } from './histogram-chart'

export type DailyFlow = { date: string; netYuan: number | null }

export function DailyFlowChart({ points, height }: { points: DailyFlow[]; height?: number }) {
  return (
    <HistogramChart
      data={points.map(point => ({ time: point.date, value: point.netYuan }))}
      label="每日净买入"
      height={height}
      formatValue={value => tradeYuan(value, true)}
      formatAxisValue={value => `${(value / 10_000).toLocaleString('zh-CN', { maximumFractionDigits: 4 })}万`}
    />
  )
}
