import {
  AreaSeries, BaselineSeries, createSeriesMarkers, HistogramSeries, LineSeries, LineStyle,
  type IChartApi, type ISeriesApi, type SeriesMarker, type Time,
} from 'lightweight-charts'
import { finiteValue, type ChartPoint, type ChartSeries } from './model'
import type { chartColors } from './presentation'

type PublicSeries = ISeriesApi<'Area'> | ISeriesApi<'Baseline'> | ISeriesApi<'Line'> | ISeriesApi<'Histogram'>

export type RenderedSeries = {
  series: ChartSeries
  api: PublicSeries[]
}

export function addChartSeries(
  chart: IChartApi,
  points: readonly ChartPoint[],
  series: ChartSeries,
  color: ReturnType<typeof chartColors>,
  format: (value: number) => string,
  visible: boolean,
  showMarkers: boolean,
) {
  const stroke = color(series.color)
  const shared = {
    visible,
    priceFormat: { type: 'custom' as const, minMove: 0.0001, formatter: format, tickmarksFormatter: (values: number[]) => values.map(value => format(value)) },
    lastValueVisible: false,
    priceLineVisible: false,
  }
  if (series.kind === 'histogram') {
    const negative = color(series.negativeColor ?? series.color)
    const bar = chart.addSeries(HistogramSeries, { ...shared, color: stroke, base: 0 })
    const marks: SeriesMarker<Time>[] = []
    bar.setData(points.map(({ time }, index) => {
      const value = finiteValue(series.values[index])
      if (value === null) return { time }
      if (value === 0) {
        marks.push({ time, position: 'atPriceMiddle', price: 0, shape: 'circle',
          size: 0.35, color: color('var(--muted-foreground)') })
      }
      return { time, value, color: value === 0 ? 'transparent' : value < 0 ? negative : stroke }
    }))
    createSeriesMarkers(bar, marks, { autoScale: false })
    bar.createPriceLine({ price: 0, color: color('var(--foreground)', 0.24), lineWidth: 1,
      lineStyle: LineStyle.Solid, axisLabelVisible: false })
    return [bar]
  }

  const groups: { time: Time; value: number; index: number }[][] = []
  let group: (typeof groups)[number] = []
  points.forEach(({ time }, index) => {
    const value = finiteValue(series.values[index])
    if (value === null) {
      if (series.disclosedPoints) return
      if (group.length) groups.push(group)
      group = []
    } else {
      group.push({ time, value, index })
    }
  })
  if (group.length) groups.push(group)

  return groups.map(group => {
    const lineOptions = {
      ...shared,
      lineWidth: series.lineWidth ?? (series.dashed ? 1 as const : 2 as const),
      lineStyle: series.dashed ? LineStyle.Dashed : LineStyle.Solid,
      pointMarkersVisible: group.length === 1 || series.disclosedPoints === true,
      lineVisible: !series.disclosedPoints || group.length > 1,
      pointMarkersRadius: series.disclosedPoints && group.length === 1 ? 4 : 2.5,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderWidth: 1,
    }
    const line = series.kind === 'area'
      ? chart.addSeries(AreaSeries, { ...lineOptions, lineColor: stroke,
        topColor: color(series.color, 0.30), bottomColor: color(series.color, 0) })
      : series.kind === 'baseline'
        ? chart.addSeries(BaselineSeries, { ...lineOptions, baseValue: { type: 'price', price: 0 },
          topLineColor: stroke, bottomLineColor: stroke, topFillColor1: color(series.color, 0.12),
          topFillColor2: color(series.color, 0), bottomFillColor1: color(series.color, 0.08),
          bottomFillColor2: color(series.color, 0.3) })
        : chart.addSeries(LineSeries, { ...lineOptions, color: stroke })
    line.setData(group.map(({ time, value }) => ({ time, value })))
    if (showMarkers) {
      const markers = group.flatMap(({ time, value, index }) => (points[index].markers ?? []).map((mark): SeriesMarker<Time> => {
        const common = { time, id: `${time}-${mark.key}`, color: color(mark.color), text: mark.label }
        if (mark.position === 'point') return { ...common, position: 'atPriceMiddle', price: value, shape: 'circle', size: 0.6 }
        return { ...common, position: mark.position === 'below' ? 'belowBar' : 'aboveBar',
          shape: mark.position === 'below' ? 'arrowUp' : 'arrowDown' }
      }))
      if (markers.length) createSeriesMarkers(line, markers)
    }
    return line
  })
}
