import type { XY } from './data'
import type { Plot } from './surface'
export const number = (n: number) => n.toLocaleString('zh-CN', { maximumFractionDigits: 3 })
export const compact = (n: number) =>
  new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
export function line(points: XY[], closed = false) {
  const path = new Path2D()
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
  if (closed) path.closePath()
  return path
}
export function rect(x: number, y: number, w: number, h: number) {
  const p = new Path2D()
  p.rect(x, y, w, h)
  return p
}
export function dot(x: number, y: number, r: number) {
  const p = new Path2D()
  p.arc(x, y, r, 0, 2 * Math.PI)
  return p
}
export function sector(x: number, y: number, inner: number, outer: number, a: number, b: number) {
  const p = new Path2D()
  p.arc(x, y, outer, a, b)
  if (inner > 0) p.arc(x, y, inner, b, a, true)
  else p.lineTo(x, y)
  p.closePath()
  return p
}
export function scale(values: number[], start: number, end: number, zero = false) {
  let min = zero ? 0 : Infinity,
    max = zero ? 0 : -Infinity
  for (const n of values)
    if (Number.isFinite(n)) {
      min = Math.min(n, min)
      max = Math.max(n, max)
    }
  if (!Number.isFinite(min)) {
    min = 0
    max = 1
  }
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1
    max += pad
    if (!zero) min -= pad
  }
  return { min, max, at: (n: number) => start + ((n - min) / (max - min)) * (end - start) }
}
export function noData(p: Plot) {
  p.showEmpty()
}
