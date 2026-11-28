import { AnalyticalChart } from './analytical-chart'

export type HeatBand = { label: string; color: string; opacity: number }
type Cell = { display: string; value: number | null; band: HeatBand }

export function HeatmapChart({
  label,
  columns,
  rows,
  legend,
}: {
  label: string
  columns: readonly { key: string; tick: string }[]
  rows: readonly { id: string; label: string; cells: Cell[] }[]
  legend: readonly HeatBand[]
}) {
  if (!columns.length || !rows.length) return null
  return (
    <section aria-label={label}>
      <AnalyticalChart
        label={label}
        height={32 + rows.length * 25}
        data={{
          kind: columns.length === 1 ? 'matrix' : 'heatmap',
          columns: columns.map((column) => column.tick),
          rows: rows.map((row) => row.label),
          cells: rows.flatMap((row, r) =>
            row.cells.map((cell, c) => ({
              row: r,
              column: c,
              value: cell.value,
              display: cell.display,
              color: cell.band.color,
              opacity: cell.band.opacity,
              detail: [row.label, columns[c].key, cell.display].join(' · '),
            })),
          ),
        }}
      />
      <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {legend.map((band) => (
          <li key={band.label} className="flex items-center gap-1">
            <i
              aria-hidden
              className="h-2 w-3 rounded-sm"
              style={{ backgroundColor: band.color, opacity: band.opacity }}
            />
            {band.label}
          </li>
        ))}
      </ul>
    </section>
  )
}
