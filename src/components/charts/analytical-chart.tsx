import { PaneSurface, type Plot } from './pane/surface'
import type { ChartData } from './pane/data'
import { categories, scatter, boxes, gauge, radar } from './pane/quantitative'
import { matrix, calendar, geography, parallel, river } from './pane/coordinates'
import { hierarchy, network } from './pane/hierarchy'

function draw(p: Plot, s: ChartData) {
  switch (s.kind) {
    case 'bar':
    case 'pictorialBar':
    case 'pie':
    case 'funnel':
      return categories(p, s)
    case 'scatter':
      return scatter(p, s)
    case 'boxplot':
      return boxes(p, s)
    case 'gauge':
      return gauge(p, s)
    case 'radar':
      return radar(p, s)
    case 'matrix':
    case 'heatmap':
      return matrix(p, s)
    case 'calendar':
      return calendar(p, s)
    case 'parallel':
      return parallel(p, s)
    case 'river':
      return river(p, s)
    case 'map':
    case 'paths':
      return geography(p, s)
    case 'tree':
    case 'treemap':
    case 'sunburst':
      return hierarchy(p, s)
    case 'graph':
    case 'sankey':
      return network(p, s)
  }
}
export function AnalyticalChart({
  data,
  label,
  height,
  onInspect,
  onSelect,
}: {
  data: ChartData
  label: string
  height?: number
  onInspect?: (id: string) => void
  onSelect?: (id: string) => void
}) {
  return (
    <PaneSurface
      label={label}
      height={height}
      paint={(p) => draw(p, data)}
      onInspect={onInspect}
      onSelect={onSelect}
    />
  )
}
export type { ChartData, Branch, Datum, Region } from './pane/data'
