import { num } from '@/lib/format'
import type { ChartMarker } from './time-series/model'
import { TrendAreaChart } from './trend-area-chart'

export type NavPoint = { date: string; value: number }
export type NavMark = { date: string; side: 'buy' | 'sell'; count: number }

export function CreatorNavChart({ points, marks, height = 216 }: { points: NavPoint[]; marks: NavMark[]; height?: number }) {
  const byDate = new Map<string, ChartMarker[]>()
  for (const { date, side, count } of marks) {
    const buy = side === 'buy'
    const marker: ChartMarker = {
      key: side,
      position: buy ? 'below' : 'above',
      color: buy ? 'var(--positive)' : 'var(--negative)',
      label: `${buy ? '买' : '卖'}${count > 1 ? `×${count}` : ''}`,
      description: `${buy ? '买入' : '卖出'} ${count} 笔`,
    }
    const day = byDate.get(date)
    if (day) day.push(marker)
    else byDate.set(date, [marker])
  }

  return (
    <figure>
      <figcaption>
        <span className="text-xs text-ink-secondary">累计净值 · 蚂蚁财富</span>
      </figcaption>
      <TrendAreaChart
        data={points.map(point => ({
          value: point.value,
          time: point.date,
          markers: byDate.get(point.date),
        }))}
        label="蚂蚁财富累计净值与买卖点"
        height={height}
        formatValue={value => num(value, 4)}
      />
    </figure>
  )
}
