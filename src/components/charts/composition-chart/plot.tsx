import { PaneSurface } from '../pane/surface'
import { line, rect } from '../pane/geometry'
import type { XY } from '../pane/data'
import { useCompositionChart } from './context'

export function CompositionChartPlot({ className }: { className?: string }) {
  const { columns, column, select, view, highlight, rows, formatValue, t, label } = useCompositionChart()
  if (!columns.length || !rows.length) return <p>{t('empty')}</p>
  return (
    <figure className={className}>
      <figcaption className="flex justify-between text-xs text-muted-foreground">
        {column?.id}
        {!column?.valid && ' · ' + t('noData')}
        <span>100%</span>
      </figcaption>
      <PaneSurface
        label={label}
        onInspect={select}
        height={240}
        paint={(p) => {
          const step = p.w / columns.length
          for (const [i, row] of rows.entries()) {
            let top: XY[] = [],
              bottom: XY[] = []
            const fill = p.color(row.color, highlight && highlight !== row.id ? 0.3 : 0.9)
            const flush = () => {
              if (top.length === 1)
                p.shape(rect(top[0][0] - step * 0.4, top[0][1], step * 0.8, bottom[0][1] - top[0][1]), fill)
              else if (top.length) p.shape(line([...top, ...bottom.reverse()], true), fill)
              top = []
              bottom = []
            }
            columns.forEach((c, j) => {
              if (!c.valid) {
                flush()
                return
              }
              const seg = c.segments[i],
                y = p.h * (1 - (seg.offset + seg.share) / 100),
                h = (p.h * seg.share) / 100
              if (view === 'bar')
                p.shape(
                  rect(j * step + 1, y, Math.max(1, step - 2), h),
                  fill,
                  c.id,
                  c.id + ' · ' + row.name + ' · ' + formatValue(seg.value!),
                )
              else {
                top.push([(j + 0.5) * step, y])
                bottom.push([(j + 0.5) * step, y + h])
              }
            })
            flush()
          }
          if (view === 'area')
            columns.forEach((c, i) =>
              p.marks.push({
                id: c.id,
                text:
                  c.id +
                  ' · ' +
                  c.segments
                    .map((s) => s.name + ' ' + (s.value == null ? '—' : formatValue(s.value)))
                    .join(' / '),
                path: rect(i * step, 0, step, p.h),
              }),
            )
        }}
      />
    </figure>
  )
}
