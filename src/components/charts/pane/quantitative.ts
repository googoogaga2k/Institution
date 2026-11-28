import type { ChartData, XY } from './data'
import type { Plot } from './surface'
import { compact, dot, line, noData, number, rect, scale, sector } from './geometry'

export function categories(p: Plot, s: Extract<ChartData, { items: unknown }>) {
  const rows = s.items.filter((d) => Number.isFinite(d.value) && (s.kind === 'bar' || d.value >= 0))
  const sum = rows.reduce((v, d) => v + d.value, 0)
  if (!rows.length || (!sum && s.kind === 'pie')) return noData(p)
  if (s.kind === 'pie') {
    const centered = s.legend === 'external'
    const r = Math.min(p.h * 0.39, p.w * (centered ? 0.44 : 0.23)),
      x = p.w * (centered ? 0.5 : 0.29),
      y = p.h / 2
    let a = -Math.PI / 2
    rows.forEach((d, i) => {
      const b = a + (2 * Math.PI * d.value) / sum,
        color = d.color ? p.color(d.color) : p.palette[i % p.palette.length]
      if (b > a)
        p.shape(
          sector(x, y, r * (centered ? 0.72 : 0.54), r, a, b),
          color,
          d.id ?? d.name,
          `${d.name} · ${number(d.value)}（${number((d.value / sum) * 100)}%）`,
        )
      a = b
      if (centered) return
      const step = Math.min(22, (p.h - 12) / rows.length),
        cy = 6 + step * (i + 0.5)
      p.shape(dot(p.w * 0.57, cy, 3), color)
      p.text(d.name + '  ' + compact(d.value), p.w * 0.59, cy, 'left', p.w * 0.38)
    })
    return
  }
  const step = (p.h - 16) / rows.length,
    left = Math.min(100, p.w * 0.25),
    end = p.w - 56
  const sx = scale(
    rows.map((d) => d.value),
    left,
    end,
    true,
  )
  const peak = Math.max(1, ...rows.map((d) => Math.abs(d.value)))
  rows.forEach((d, i) => {
    const y = 8 + (i + 0.5) * step,
      h = step * 0.66,
      color = d.color ? p.color(d.color) : p.palette[s.kind === 'funnel' ? i % p.palette.length : 0]
    const label = [d.name, number(d.value), d.detail].filter(Boolean).join(' · ')
    p.text(d.name, left - 7, y, 'right', left - 10)
    if (s.kind === 'funnel') {
      const center = (left + end) / 2,
        w = ((end - left) * d.value) / peak,
        w2 = ((end - left) * (rows[i + 1]?.value ?? d.value)) / peak
      p.shape(
        line(
          [
            [center - w / 2, y - h / 2],
            [center + w / 2, y - h / 2],
            [center + w2 / 2, y + h / 2],
            [center - w2 / 2, y + h / 2],
          ],
          true,
        ),
        color,
        d.id ?? d.name,
        label,
      )
    } else if (s.kind === 'pictorialBar') {
      const path = new Path2D(),
        width = ((end - left) * d.value) / peak,
        unit = (end - left) / 18
      for (let pos = 0; pos < width && unit > 0; pos += unit)
        path.rect(left + pos, y - h / 3, Math.min(unit * 0.74, width - pos), (h * 2) / 3)
      p.shape(path, color, d.id ?? d.name, label)
    } else
      p.shape(
        rect(
          Math.min(sx.at(0), sx.at(d.value)),
          y - h / 2,
          Math.max(1, Math.abs(sx.at(d.value) - sx.at(0))),
          h,
        ),
        d.value < 0 ? p.color('var(--negative)') : color,
        d.id ?? d.name,
        label,
      )
    p.text(compact(d.value), p.w - 4, y, 'right', 49)
  })
}

export function scatter(p: Plot, s: Extract<ChartData, { kind: 'scatter' }>) {
  const pts = s.points.filter((d) => Number.isFinite(d.x) && Number.isFinite(d.y))
  if (!pts.length) return noData(p)
  const x = scale(
      pts.map((d) => d.x),
      49,
      p.w - 22,
      true,
    ),
    y = scale(
      pts.map((d) => d.y),
      p.h - 39,
      24,
      true,
    )
  p.text(s.yLabel, 3, 9)
  p.text(s.xLabel, p.w - 6, p.h - 6, 'right')
  for (const f of [0, 0.5, 1]) {
    const vx = x.min + f * (x.max - x.min),
      vy = y.min + f * (y.max - y.min),
      cy = y.at(vy)
    p.shape(
      line([
        [49, cy],
        [p.w - 22, cy],
      ]),
      p.grid,
      undefined,
      undefined,
      true,
    )
    p.text(compact(vy), 44, cy, 'right')
    p.text(compact(vx), x.at(vx), p.h - 25, 'center')
  }
  for (const d of pts)
    p.shape(
      dot(x.at(d.x), y.at(d.y), d.id === s.active ? 6 : 4),
      p.color('var(--trend-area-line)', d.id === s.active ? 1 : 0.65),
      d.id,
      `${d.name} · ${s.xLabel} ${number(d.x)} · ${s.yLabel} ${number(d.y)}`,
    )
}

export function radar(p: Plot, s: Extract<ChartData, { kind: 'radar' }>) {
  const { axes } = s
  if (axes.length < 3 || !axes.some((a) => a.value != null)) return noData(p)
  const cx = p.w / 2,
    cy = p.h / 2 + 4,
    r = Math.max(1, Math.min(p.h * 0.34, p.w * 0.3))
  const pos = (i: number, f: number): XY => {
    const a = (i * 2 * Math.PI) / axes.length - Math.PI / 2
    return [cx + r * f * Math.cos(a), cy + r * f * Math.sin(a)]
  }
  for (const f of [0.25, 0.5, 0.75, 1])
    p.shape(
      line(
        axes.map((_, i) => pos(i, f)),
        true,
      ),
      p.grid,
      undefined,
      undefined,
      true,
    )
  const pts: XY[] = []
  axes.forEach((a, i) => {
    const [x, y] = pos(i, 1.2)
    p.text(a.name, x, y, 'center', Math.max(30, p.w / 3))
    p.shape(line([[cx, cy], pos(i, 1)]), p.grid, undefined, undefined, true)
    if (a.value != null && Number.isFinite(a.value) && a.max > 0)
      pts.push(pos(i, Math.max(0, Math.min(1, a.value / a.max))))
  })
  if (pts.length === axes.length) {
    const path = line(pts, true)
    p.shape(path, p.color('var(--trend-area-line)', 0.13))
    p.shape(path, p.palette[0], undefined, undefined, true)
  }
  axes.forEach((a, i) => {
    if (a.value != null && Number.isFinite(a.value) && a.max > 0)
      p.shape(
        dot(...pos(i, Math.max(0, Math.min(1, a.value / a.max))), 3),
        p.palette[0],
        a.name,
        a.name + ' · ' + number(a.value),
      )
  })
}

export function boxes(p: Plot, s: Extract<ChartData, { kind: 'boxplot' }>) {
  const rows = s.boxes.filter((d) =>
    [d.low, d.q1, d.median, d.q3, d.high].every((v, i, a) => Number.isFinite(v) && (!i || a[i - 1] <= v)),
  )
  if (!rows.length) return noData(p)
  const y = scale(
      rows.flatMap((d) => [d.low, d.high]),
      p.h - 28,
      15,
    ),
    step = (p.w - 44) / rows.length
  for (const f of [0, 0.5, 1]) {
    const n = y.min + (y.max - y.min) * f
    p.text(compact(n), 39, y.at(n), 'right')
    p.shape(
      line([
        [44, y.at(n)],
        [p.w, y.at(n)],
      ]),
      p.grid,
      undefined,
      undefined,
      true,
    )
  }
  rows.forEach((d, i) => {
    const x = 44 + step * (i + 0.5),
      half = Math.min(24, step * 0.33),
      detail = [d.low, d.q1, d.median, d.q3, d.high].map(number).join(' / ')
    for (const v of [d.low, d.high])
      p.shape(
        line([
          [x - half / 2, y.at(v)],
          [x + half / 2, y.at(v)],
        ]),
        p.ink,
        undefined,
        undefined,
        true,
      )
    p.shape(
      line([
        [x, y.at(d.high)],
        [x, y.at(d.low)],
      ]),
      p.ink,
      undefined,
      undefined,
      true,
    )
    p.shape(
      rect(x - half, y.at(d.q3), half * 2, Math.max(1, y.at(d.q1) - y.at(d.q3))),
      p.palette[0],
      d.name,
      d.name + ' · 最低 / Q1 / 中位 / Q3 / 最高：' + detail,
    )
    p.shape(
      line([
        [x - half, y.at(d.median)],
        [x + half, y.at(d.median)],
      ]),
      p.color('var(--background)'),
      undefined,
      undefined,
      true,
    )
    p.text(d.name, x, p.h - 9, 'center', step * 0.92)
  })
}

export function gauge(p: Plot, s: Extract<ChartData, { kind: 'gauge' }>) {
  if (s.value == null || !Number.isFinite(s.value) || !(s.max > s.min)) return noData(p)
  const r = Math.max(1, Math.min(p.w * 0.39, p.h * 0.63)),
    cx = p.w / 2,
    cy = p.h * 0.72
  const start = Math.PI,
    end = 2 * Math.PI
  p.shape(sector(cx, cy, r * 0.78, r, start, end), p.grid)
  const angle = start + Math.PI * Math.max(0, Math.min(1, (s.value - s.min) / (s.max - s.min)))
  p.shape(sector(cx, cy, r * 0.78, r, start, angle), p.palette[0], s.name, s.name + ' · ' + number(s.value))
  p.text(compact(s.min), cx - r, cy + 12, 'center')
  p.text(compact(s.max), cx + r, cy + 12, 'center')
  p.text(s.name, cx, cy + 14, 'center')
  p.ctx.save()
  const style = getComputedStyle(p.ctx.canvas)
  p.ctx.font = '600 ' + style.getPropertyValue('--text-kpi').trim() + ' ' + style.fontFamily
  p.text(number(s.value), cx, cy - 10, 'center')
  p.ctx.restore()
}
