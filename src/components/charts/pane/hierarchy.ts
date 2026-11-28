import type { ChartData, Branch, Network, XY } from './data'
import type { Plot } from './surface'
import { dot, line, noData, number, rect, sector } from './geometry'
import { buildTreemap, layoutTreemap, type TreemapNode } from './treemap-layout'

export function hierarchy(p: Plot, s: Extract<ChartData, { root: unknown }>) {
  const weight = (n: Branch): number =>
    n.children?.length ? n.children.reduce((v, c) => v + weight(c), 0) : Math.max(0, n.value ?? 0)
  const levels = (n: Branch): number => 1 + Math.max(0, ...(n.children ?? []).map(levels))
  const children = s.root.children ?? [],
    depth = levels(s.root)
  if (s.kind === 'tree') {
    let leaf = 0
    const count = (n: Branch): number =>
      n.children?.length ? n.children.reduce((v, c) => v + count(c), 0) : 1
    const total = count(s.root)
    function place(n: Branch, d: number): XY {
      const x = 18 + (d * (p.w - 94)) / Math.max(1, depth - 1),
        kids = (n.children ?? []).map((c) => place(c, d + 1))
      const y = kids.length
        ? kids.reduce((v, k) => v + k[1], 0) / kids.length
        : ((++leaf - 0.5) * p.h) / total
      for (const [cx, cy] of kids)
        p.shape(
          line([
            [x, y],
            [(x + cx) / 2, y],
            [(x + cx) / 2, cy],
            [cx, cy],
          ]),
          p.grid,
          undefined,
          undefined,
          true,
        )
      p.shape(dot(x, y, 5), p.palette[d % p.palette.length], n.id ?? n.name, n.name)
      p.text(n.name, x + 7, Math.max(8, y - 9), 'left', 80)
      return [x, y]
    }
    place(s.root, 0)
    return
  }
  if (!weight(s.root)) return noData(p)
  if (s.kind === 'treemap') {
    const node = (n: Branch, id: string): TreemapNode => {
      const base = { id: n.id ?? id, label: n.name, color: n.color, description: n.detail }
      return n.children?.length
        ? { ...base, children: n.children.map((c, i) => node(c, id + '/' + i)) }
        : { ...base, value: weight(n) }
    }
    const { nodes } = buildTreemap(
      (children.length ? children : [s.root]).map((n, i) => node(n, String(i))),
      p.palette,
      p.ink,
    )
    for (const t of layoutTreemap(nodes, p.w, p.h)) {
      p.shape(
        rect(t.x + 1, t.y + 1, Math.max(0.1, t.width - 2), Math.max(0.1, t.height - 2)),
        p.color(t.color),
        t.id,
        t.label +
          ' · ' +
          number(t.value) +
          ' · ' +
          number(t.share * 100) +
          '%' +
          (t.description ? ' · ' + t.description : ''),
      )
      if (t.width > 40 && t.height > 18) {
        p.ctx.fillStyle = p.color('var(--background)')
        p.ctx.textAlign = 'left'
        p.ctx.fillText(t.label, t.x + 5, t.y + t.height / 2, t.width - 10)
      }
    }
    return
  }
  const cx = p.w / 2,
    cy = p.h / 2,
    r = Math.min(p.w, p.h) * 0.44,
    ring = r / Math.max(1, depth - 1)
  function arcs(items: Branch[], start: number, end: number, d: number) {
    const sum = items.reduce((v, c) => v + weight(c), 0)
    if (!sum) return
    let a = start
    items.forEach((c, i) => {
      const v = weight(c),
        b = a + ((end - start) * v) / sum
      if (b > a) {
        p.shape(
          sector(cx, cy, d * ring, (d + 1) * ring, a, b),
          c.color ? p.color(c.color) : p.palette[(i + d) % p.palette.length],
          c.id ?? c.name,
          c.name + ' · ' + number(v),
        )
        if (c.children) arcs(c.children, a, b, d + 1)
      }
      a = b
    })
  }
  arcs(children.length ? children : [s.root], -Math.PI / 2, 1.5 * Math.PI, 0)
}

export function network(p: Plot, s: Network & { kind: 'graph' | 'sankey' }) {
  const nodes = s.nodes,
    ids = new Map(nodes.map((n, i) => [n.id, i]))
  if (!nodes.length) return noData(p)
  const links = s.links.flatMap((l) => {
    const a = ids.get(l.source),
      b = ids.get(l.target)
    return a == null || b == null || !Number.isFinite(l.value) || l.value < 0
      ? []
      : [{ a, b, value: l.value }]
  })
  if (s.kind === 'graph') {
    const coords: XY[] = nodes.map((_, i) => [
      p.w / 2 + Math.cos((2 * Math.PI * i) / nodes.length) * p.w * 0.32,
      p.h / 2 + Math.sin((2 * Math.PI * i) / nodes.length) * p.h * 0.35,
    ])
    links.forEach((l) =>
      p.shape(
        line([coords[l.a], coords[l.b]]),
        p.grid,
        String(l.a) + '-' + l.b,
        nodes[l.a].name + ' → ' + nodes[l.b].name + ' · ' + number(l.value),
        true,
      ),
    )
    nodes.forEach((n, i) => {
      const [x, y] = coords[i]
      p.shape(dot(x, y, 6), p.palette[i % p.palette.length], n.id, n.name)
      p.text(n.name, x, y + 15, 'center', p.w * 0.3)
    })
    return
  }
  // 有向无环图按最长进入路径分列；所有列共享同一条金额比例尺。
  const pending = nodes.map(() => 0),
    incoming = nodes.map(() => 0),
    outgoing = nodes.map(() => 0),
    layers = nodes.map(() => 0)
  const edges = nodes.map(() => [] as typeof links)
  links.forEach((l) => {
    pending[l.b]++
    incoming[l.b] += l.value
    outgoing[l.a] += l.value
    edges[l.a].push(l)
  })
  const queue = nodes.flatMap((_, i) => (pending[i] ? [] : [i]))
  for (let i = 0; i < queue.length; i++)
    for (const e of edges[queue[i]]) {
      layers[e.b] = Math.max(layers[e.b], layers[e.a] + 1)
      if (--pending[e.b] === 0) queue.push(e.b)
    }
  if (queue.length !== nodes.length) {
    p.text('桑基图需要无环的流向数据', p.w / 2, p.h / 2, 'center')
    return
  }
  const columns = Array.from({ length: Math.max(...layers) + 1 }, () => [] as number[])
  layers.forEach((d, i) => columns[d].push(i))
  const weights = nodes.map((_, i) => Math.max(incoming[i], outgoing[i]))
  const pad = Math.min(14, p.h / (2 * Math.max(...columns.map((c) => c.length))))
  const k = Math.min(
    ...columns.map(
      (c) =>
        (p.h - pad * (c.length + 1)) /
        Math.max(
          1,
          c.reduce((v, i) => v + weights[i], 0),
        ),
    ),
  )
  const coords: XY[] = nodes.map(() => [0, 0])
  columns.forEach((c, d) => {
    let y = pad
    const x = 14 + (d * (p.w - 38)) / Math.max(1, columns.length - 1)
    for (const i of c) {
      coords[i] = [x, y]
      y += weights[i] * k + pad
    }
  })
  const from = nodes.map(() => 0),
    to = nodes.map(() => 0)
  links.forEach((l) => {
    if (!l.value) return
    const [ax, ay] = coords[l.a],
      [bx, by] = coords[l.b],
      x = ax + 9,
      y = ay + from[l.a],
      y2 = by + to[l.b],
      h = l.value * k,
      mid = (x + bx) / 2,
      path = new Path2D()
    path.moveTo(x, y)
    path.bezierCurveTo(mid, y, mid, y2, bx, y2)
    path.lineTo(bx, y2 + h)
    path.bezierCurveTo(mid, y2 + h, mid, y + h, x, y + h)
    path.closePath()
    p.shape(
      path,
      p.color(p.palette[l.a % p.palette.length], 0.38),
      l.a + '-' + l.b,
      nodes[l.a].name + ' → ' + nodes[l.b].name + ' · ' + number(l.value),
    )
    from[l.a] += h
    to[l.b] += h
  })
  nodes.forEach((n, i) => {
    const [x, y] = coords[i],
      h = Math.max(2, weights[i] * k)
    p.shape(rect(x, y, 9, h), p.palette[i % p.palette.length], n.id, n.name + ' · ' + number(weights[i]))
    const last = layers[i] === columns.length - 1
    p.text(n.name, last ? x - 4 : x + 13, y + h / 2, last ? 'right' : 'left', p.w * 0.3)
  })
}
