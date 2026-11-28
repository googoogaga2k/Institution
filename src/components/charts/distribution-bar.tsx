import { PaneSurface } from './pane/surface'
import { rect } from './pane/geometry'

export function DistributionBar({
  segments,
  label,
  formatValue,
  className,
}: {
  segments: readonly { value: number; color: string; title: string }[]
  label: string
  formatValue: (v: number) => string
  className?: string
}) {
  const rows = segments.filter((d) => d.value > 0 && Number.isFinite(d.value)),
    sum = rows.reduce((v, d) => v + d.value, 0)
  if (!sum) return null
  return (
    <PaneSurface
      label={label}
      height={12}
      className={className}
      paint={(p) => {
        let x = 0
        for (const d of rows) {
          const w = (p.w * d.value) / sum
          p.shape(
            rect(x, 1, Math.max(0.5, w - 1), p.h - 2),
            p.color(d.color),
            d.title,
            d.title + ' · ' + formatValue(d.value),
          )
          x += w
        }
      }}
    />
  )
}
