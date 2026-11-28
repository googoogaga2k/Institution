import { PaneSurface } from './pane/surface'
import { dot, line, noData, rect, scale } from './pane/geometry'
import type { XY } from './pane/data'

/** 离散期数的排名走势，排名越靠前纵坐标越高。 */
export function RankHistoryChart({
  periods,
  rows,
  label,
  height = 220,
}: {
  periods: readonly string[]
  rows: readonly { id: string; name: string; ranks: readonly (number | null)[] }[]
  label: string
  height?: number
}) {
  return (
    <PaneSurface
      label={label}
      height={height}
      paint={(p) => {
        const ranks = rows.flatMap((row) =>
          row.ranks.filter((r): r is number => r != null && Number.isInteger(r) && r >= 1),
        )
        if (!ranks.length || !periods.length) return noData(p)
        const y = scale([1, Math.max(2, ...ranks)], 15, p.h - 30)
        const x = (i: number) => 36 + (p.w - 60) * (periods.length === 1 ? 0.5 : i / (periods.length - 1))
        const every = Math.max(1, Math.ceil((50 * periods.length) / p.w))
        periods.forEach((v, i) => {
          if (i % every === 0) p.text(v, x(i), p.h - 10, 'center')
        })
        for (const rank of new Set([1, Math.ceil(y.max / 2), y.max])) {
          p.text(String(rank), 22, y.at(rank), 'right')
          p.shape(
            line([
              [30, y.at(rank)],
              [p.w - 8, y.at(rank)],
            ]),
            p.grid,
            undefined,
            undefined,
            true,
          )
        }
        rows.forEach((row, j) => {
          let prev: XY | undefined
          const color = p.palette[j % p.palette.length]
          periods.forEach((period, i) => {
            const r = row.ranks[i]
            if (r == null || !Number.isInteger(r) || r < 1) {
              prev = undefined
              return
            }
            const point: XY = [x(i), y.at(r)]
            if (prev) p.shape(line([prev, point]), color, undefined, undefined, true)
            p.shape(dot(...point, 3), color, row.id, period + ' · ' + row.name + ' · 第 ' + r + ' 名')
            prev = point
          })
        })
      }}
    />
  )
}

export function StatusHistoryChart({
  periods,
  label,
}: {
  periods: readonly { id: string; label: string; status: string; color: string }[]
  label: string
}) {
  return (
    <PaneSurface
      label={label}
      height={40}
      paint={(p) => {
        if (!periods.length) return noData(p)
        const width = p.w / periods.length
        periods.forEach((v, i) =>
          p.shape(
            rect(i * width, 2, Math.max(0.5, width - 1), 16),
            p.color(v.color),
            v.id,
            v.label + ' · ' + v.status,
          ),
        )
        p.text(periods[0].label, 0, 31)
        if (periods.length > 1) p.text(periods[periods.length - 1].label, p.w, 31, 'right')
      }}
    />
  )
}
