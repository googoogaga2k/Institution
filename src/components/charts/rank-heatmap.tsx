import { HeatmapChart } from './heatmap-chart'

export type RankDay = { period: string; rank: number | null }
export type RankRow = { id: string; name: string; days: RankDay[] }

const BAND = [
  { label: '前 3 名', color: 'var(--trend-area-line)', opacity: 1 },
  { label: '4–10 名', color: 'var(--trend-area-line)', opacity: 0.45 },
  { label: '11 名及以后', color: 'var(--trend-area-line)', opacity: 0.22 },
  { label: '快照未见', color: 'var(--muted)', opacity: 1 },
] as const

export function RankHeatmap({ rows, periods }: { rows: RankRow[]; periods: string[] }) {
  return (
    <HeatmapChart label="在榜轨迹" legend={BAND}
      columns={periods.map(key => ({ key, tick: key.slice(5) }))}
      rows={rows.map(row => {
        const ranks = new Map(row.days.map(({ period, rank }) => [period, rank]))
        return {
          id: row.id,
          label: row.name,
          cells: periods.map(period => {
            const rank = ranks.get(period)
            const band = rank == null ? BAND[3] : rank <= 3 ? BAND[0] : rank <= 10 ? BAND[1] : BAND[2]
            return { band, value: rank ?? null, display: rank == null ? band.label : `第 ${rank} 名` }
          }),
        }
      })} />
  )
}
