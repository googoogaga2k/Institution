export type Datum = { name: string; value: number; id?: string; color?: string; detail?: string }
export type Branch = {
  name: string
  value?: number
  children?: Branch[]
  detail?: string
  id?: string
  color?: string
}
export type Network = {
  nodes: { id: string; name: string }[]
  links: { source: string; target: string; value: number }[]
}
export type XY = [number, number]
export type Region = { name: string; polygons: XY[][][]; value?: number }
export type ChartData =
  | { kind: 'pie'; items: Datum[]; legend?: 'side' | 'external' }
  | { kind: 'funnel' | 'pictorialBar' | 'bar'; items: Datum[] }
  | {
      kind: 'scatter'
      xLabel: string
      yLabel: string
      points: { id: string; name: string; x: number; y: number }[]
      active?: string
    }
  | { kind: 'radar'; axes: { name: string; max: number; value: number | null }[] }
  | {
      kind: 'boxplot'
      boxes: { name: string; low: number; q1: number; median: number; q3: number; high: number }[]
    }
  | {
      kind: 'heatmap' | 'matrix'
      columns: string[]
      rows: string[]
      cells: {
        column: number
        row: number
        value: number | null
        display?: string
        detail?: string
        opacity?: number
        color?: string
      }[]
    }
  | {
      kind: 'map' | 'paths'
      regions: Region[]
      points?: { name: string; location: XY; value?: number }[]
      paths?: { name: string; points: XY[] }[]
    }
  | ({ kind: 'graph' | 'sankey' } & Network)
  | { kind: 'tree' | 'treemap' | 'sunburst'; root: Branch }
  | { kind: 'parallel'; axes: string[]; samples: { name: string; values: (number | null)[] }[] }
  | { kind: 'gauge'; name: string; value: number | null; min: number; max: number }
  | { kind: 'river'; periods: string[]; layers: { name: string; values: (number | null)[] }[] }
  | { kind: 'calendar'; year: number; days: { date: string; value: number }[] }
