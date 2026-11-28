import type { ChartData, XY } from './data'
import type { Plot } from './surface'
import { dot, line, noData, number, rect, scale } from './geometry'

export function matrix(p: Plot, s: Extract<ChartData, { cells: unknown }>) {
  if (!s.rows.length || !s.columns.length || !s.cells.length) return noData(p)
  const left = Math.min(110, p.w * 0.25),
    cw = (p.w - left - 4) / s.columns.length,
    ch = (p.h - 26) / s.rows.length
  const vals = s.cells.flatMap((c) => (c.value != null && Number.isFinite(c.value) ? [c.value] : []))
  const intensity = scale(vals, 0.16, 0.9)
  const every = Math.max(1, Math.ceil(46 / cw))
  s.columns.forEach((v, i) => {
    if (i % every === 0) p.text(v, left + (i + 0.5) * cw, p.h - 12, 'center', cw * every - 2)
  })
  s.rows.forEach((v, i) => p.text(v, left - 5, (i + 0.5) * ch, 'right', left - 8))
  s.cells.forEach((d) => {
    if (!s.rows[d.row] || !s.columns[d.column]) return
    const x = left + d.column * cw,
      y = d.row * ch,
      val = d.display ?? (d.value == null ? '—' : number(d.value))
    p.shape(
      rect(x + 1, y + 1, Math.max(0.5, cw - 2), Math.max(0.5, ch - 2)),
      d.color
        ? p.color(d.color, d.opacity ?? 1)
        : d.value == null
          ? p.grid
          : p.color('var(--trend-area-line)', intensity.at(d.value)),
      d.row + ':' + d.column,
      d.detail ?? s.rows[d.row] + ' · ' + s.columns[d.column] + ' · ' + val,
    )
    if (s.kind === 'matrix' && cw > 23 && ch > 13) p.text(val, x + cw / 2, y + ch / 2, 'center', cw - 4)
  })
}

export function calendar(p: Plot, s: Extract<ChartData, { kind: 'calendar' }>) {
  if (!s.days.length) return noData(p)
  const start = Date.UTC(s.year, 0, 1),
    offset = (new Date(start).getUTCDay() + 6) % 7
  const days = (Date.UTC(s.year + 1, 0, 1) - start) / 86400000
  const cw = (p.w - 33) / Math.ceil((days + offset) / 7),
    ch = (p.h - 22) / 7
  const items = new Map(s.days.map((d) => [d.date, d.value])),
    heat = scale(
      s.days.map((d) => d.value),
      0.18,
      0.95,
    )
  ;['一', '二', '三', '四', '五', '六', '日'].forEach((v, i) => p.text(v, 20, 22 + (i + 0.5) * ch, 'right'))
  for (let i = 0; i < days; i++) {
    const day = new Date(start + i * 86400000),
      key = day.toISOString().slice(0, 10),
      col = Math.floor((i + offset) / 7),
      row = (i + offset) % 7
    const x = 29 + col * cw,
      y = 22 + row * ch,
      value = items.get(key)
    if (day.getUTCDate() === 1 && (p.w > 480 || day.getUTCMonth() % 2 === 0))
      p.text(day.getUTCMonth() + 1 + '月', x, 10)
    p.shape(
      rect(x, y, Math.max(0.6, cw - 1), Math.max(0.6, ch - 1)),
      value == null ? p.grid : p.color('var(--trend-area-line)', heat.at(value)),
      key,
      key + ' · ' + (value == null ? '未披露' : number(value)),
    )
  }
}

export function geography(p: Plot, s: Extract<ChartData, { regions: unknown }>) {
  const coords = s.regions
    .flatMap((r) => r.polygons.flat(2))
    .concat(
      (s.paths ?? []).flatMap((a) => a.points),
      (s.points ?? []).map((point) => point.location),
    )
    .filter((pt) => pt.every(Number.isFinite))
  if (!coords.length) return noData(p)
  const xs = scale(
      coords.map((a) => a[0]),
      0,
      1,
    ),
    ys = scale(
      coords.map((a) => a[1]),
      0,
      1,
    )
  const k = Math.min((p.w - 20) / (xs.max - xs.min), (p.h - 20) / (ys.max - ys.min))
  const proj = ([x, y]: XY): XY => [
    p.w / 2 + (x - (xs.max + xs.min) / 2) * k,
    p.h / 2 - (y - (ys.max + ys.min) / 2) * k,
  ]
  const heat = scale(
    s.regions.flatMap((r) => (r.value == null ? [] : [r.value])),
    0.15,
    0.86,
  )
  s.regions.forEach((r) => {
    const path = new Path2D()
    r.polygons.forEach((poly) => poly.forEach((ring) => path.addPath(line(ring.map(proj), true))))
    p.shape(
      path,
      r.value == null ? p.grid : p.color('var(--trend-area-line)', heat.at(r.value)),
      r.name,
      r.name + ' · ' + (r.value == null ? '未披露' : number(r.value)),
    )
    p.shape(path, p.color('var(--background)'), undefined, undefined, true)
  })
  for (const point of s.points ?? []) {
    if (!point.location.every(Number.isFinite)) continue
    const [x, y] = proj(point.location)
    p.shape(
      dot(x, y, 4),
      p.palette[0],
      point.name,
      point.name +
        ' · ' +
        point.location.join(', ') +
        (point.value == null ? '' : ' · ' + number(point.value)),
    )
  }
  if (s.kind === 'paths')
    (s.paths ?? []).forEach((r, i) => {
      const pts = r.points.map(proj)
      if (!pts.length) return
      p.ctx.lineWidth = 2
      p.shape(line(pts), p.palette[i % p.palette.length], r.name, r.name, true)
      p.ctx.lineWidth = 1
      p.shape(dot(...pts[0], 3), p.ink)
      p.shape(dot(...pts[pts.length - 1], 4), p.palette[i % p.palette.length], r.name, r.name)
    })
}

export function parallel(p: Plot, s: Extract<ChartData, { kind: 'parallel' }>) {
  if (s.axes.length < 2 || !s.samples.length) return noData(p)
  const scales = s.axes.map((_, i) =>
    scale(
      s.samples.flatMap((d) => (d.values[i] == null ? [] : [d.values[i]!])),
      p.h - 28,
      24,
    ),
  )
  const x = (i: number) => 40 + ((p.w - 80) * i) / (s.axes.length - 1)
  scales.forEach((v, i) => {
    p.shape(
      line([
        [x(i), 24],
        [x(i), p.h - 28],
      ]),
      p.grid,
      undefined,
      undefined,
      true,
    )
    p.text(s.axes[i], x(i), 10, 'center')
    p.text(number(v.max), x(i) + 4, 26)
    p.text(number(v.min), x(i), p.h - 12, 'center')
  })
  s.samples.forEach((sample, j) => {
    const path = new Path2D()
    let joined = false
    scales.forEach((v, i) => {
      const n = sample.values[i]
      if (n == null || !Number.isFinite(n)) {
        joined = false
        return
      }
      if (joined) path.lineTo(x(i), v.at(n))
      else path.moveTo(x(i), v.at(n))
      joined = true
    })
    p.shape(
      path,
      p.palette[j % p.palette.length],
      sample.name,
      sample.name + ' · ' + sample.values.map((v, i) => s.axes[i] + ' ' + (v ?? '—')).join(' / '),
      true,
    )
  })
}

export function river(p: Plot, s: Extract<ChartData, { kind: 'river' }>) {
  const n = s.periods.length
  const totals = s.periods.map((_, i) =>
    s.layers.every((l) => l.values[i] != null && Number.isFinite(l.values[i]) && l.values[i]! >= 0)
      ? s.layers.reduce((sum, l) => sum + l.values[i]!, 0)
      : null,
  )
  const max = Math.max(0, ...totals.map((v) => v ?? 0))
  if (!n || !max) return noData(p)
  const k = (p.h - 35) / max,
    x = (i: number) => 10 + (p.w - 20) * (n === 1 ? 0.5 : i / (n - 1)),
    base = totals.map((v) => (p.h - 20) / 2 + ((v ?? 0) * k) / 2)
  s.layers.forEach((l, j) => {
    let top: XY[] = [],
      bottom: XY[] = [],
      indices: number[] = []
    const flush = () => {
      if (top.length === 1) {
        const [cx, cy] = top[0]
        p.shape(rect(cx - 2, cy, 4, bottom[0][1] - cy), p.palette[j % p.palette.length], l.name, l.name)
      } else if (top.length)
        p.shape(line([...top, ...bottom.toReversed()], true), p.palette[j % p.palette.length])
      // 按相邻样本的中线划分命中区域，提示中保留该期的真实数值。
      const mid = (a: XY, b: XY): XY => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      indices.forEach((index, k) => {
        const t = top[k],
          b = bottom[k],
          prev = Math.max(0, k - 1),
          next = Math.min(k + 1, indices.length - 1)
        const path =
          indices.length === 1
            ? rect(t[0] - 2, t[1], 4, b[1] - t[1])
            : line(
                [mid(top[prev], t), t, mid(t, top[next]), mid(b, bottom[next]), b, mid(bottom[prev], b)],
                true,
              )
        p.marks.push({
          id: l.name + ':' + index,
          text: s.periods[index] + ' · ' + l.name + ' · ' + number(l.values[index]!),
          path,
        })
      })
      top = []
      bottom = []
      indices = []
    }
    for (let i = 0; i < n; i++) {
      if (totals[i] === null) {
        flush()
        continue
      }
      indices.push(i)
      bottom.push([x(i), base[i]])
      base[i] -= l.values[i]! * k
      top.push([x(i), base[i]])
    }
    flush()
  })
  const step = Math.max(1, Math.ceil((n * 50) / p.w))
  s.periods.forEach((v, i) => {
    if (i % step === 0) p.text(v, x(i), p.h - 9, i === 0 ? 'left' : i === n - 1 ? 'right' : 'center')
  })
}
