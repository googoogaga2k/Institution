import { PaneSurface } from './pane/surface'
import { rect } from './pane/geometry'

export function ValueBar({
  label,
  value,
  max,
  diverging = false,
  className,
  color,
  height = diverging ? 18 : 8,
}: {
  label?: string
  value: number
  max: number
  diverging?: boolean
  className?: string
  color?: string
  height?: number
}) {
  const limit = Number.isFinite(max) && max > 0 ? max : 1
  const v = Number.isFinite(value) ? Math.max(diverging ? -limit : 0, Math.min(limit, value)) : 0
  return (
    <div
      role={label ? 'meter' : undefined}
      aria-label={label}
      aria-valuemin={diverging ? -limit : 0}
      aria-valuemax={limit}
      aria-valuenow={v}
      className={className}
    >
      <PaneSurface
        label={label ?? '数值条'}
        height={height}
        interactive={false}
        paint={(p) => {
          const width = ((Math.abs(v) / limit) * p.w) / (diverging ? 2 : 1),
            origin = diverging ? p.w / 2 : 0
          p.shape(rect(0, 0, p.w, p.h), p.grid)
          if (diverging) p.shape(rect(origin, 0, 1, p.h), p.ink)
          const ink = color ?? (v < 0 ? 'var(--negative)' : 'var(--trend-area-line)')
          p.shape(rect(v < 0 ? origin - width : origin, 0, width, p.h), p.color(ink, 0.82))
        }}
      />
    </div>
  )
}
