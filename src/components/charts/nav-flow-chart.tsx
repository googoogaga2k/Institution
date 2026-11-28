import { useEffect, useRef } from 'react'
import {
  AreaSeries,
  HistogramSeries,
  LineSeries,
  createChart,
  createSeriesMarkers,
  type Time,
  type SeriesMarker,
} from 'lightweight-charts'
import { chartColors, chartOptions } from './time-series/presentation'
import { useColorMode } from '@/lib/appearance'
import { timeKey } from './time-series/model'
import { num, tradeYuan } from '@/lib/format'

export type NavFlowDay = {
  date: string
  nav: number | null
  net: number | null
  buys: number
  sells: number
  other: number
}

/** 两个 pane 共用一个横轴，单位净值和净买入各用自己的纵轴。 */
export function NavFlowChart({
  days,
  pinnedDate,
  onInspect,
  onPin,
}: {
  days: NavFlowDay[]
  pinnedDate?: string
  onInspect: (date: string) => void
  onPin: (date: string) => void
}) {
  const host = useRef<HTMLElement>(null)
  const mode = useColorMode()
  const selectDate = useRef<((date?: string) => void) | null>(null)
  useEffect(() => {
    if (!host.current || !days.length) return
    const el = host.current,
      color = chartColors(el)
    const chart = createChart(el, chartOptions(el, false, false, false))
    const nav = chart.addSeries(AreaSeries, {
      lineColor: color('var(--trend-area-line)'),
      topColor: color('var(--trend-area-line)', 0.18),
      bottomColor: 'transparent',
      lastValueVisible: false,
      priceLineVisible: false,
      priceFormat: { type: 'custom', minMove: 0.0001, formatter: (v: number) => num(v, 4) },
    })
    nav.setData(days.flatMap((d) => (d.nav == null ? [] : [{ time: d.date, value: d.nav }])))
    const bars = chart.addSeries(
      HistogramSeries,
      {
        lastValueVisible: false,
        priceLineVisible: false,
        priceFormat: { type: 'custom', minMove: 0.01, formatter: (v: number) => tradeYuan(v, true) },
      },
      1,
    )
    bars.setData(
      days.map((d) =>
        d.net == null
          ? { time: d.date }
          : { time: d.date, value: d.net, color: color(d.net < 0 ? 'var(--negative)' : 'var(--positive)') },
      ),
    )
    const dates = chart.addSeries(LineSeries, { visible: false })
    dates.setData(days.map((d) => ({ time: d.date, value: 0 })))
    const noNav = chart.addSeries(
      LineSeries,
      {
        lineVisible: false,
        pointMarkersVisible: false,
        lastValueVisible: false,
        priceLineVisible: false,
        crosshairMarkerVisible: false,
      },
      1,
    )
    noNav.setData(
      days
        .filter((d) => d.nav == null && d.buys + d.sells + d.other > 0)
        .map((d) => ({ time: d.date, value: d.net ?? 0 })),
    )
    const marks = (eligible: NavFlowDay[]) =>
      eligible.flatMap((d) => {
        const dots: SeriesMarker<Time>[] = []
        if (d.buys)
          dots.push({
            time: d.date,
            position: 'belowBar',
            shape: 'arrowUp',
            color: color('var(--positive)'),
            text: '买' + d.buys,
          })
        if (d.sells)
          dots.push({
            time: d.date,
            position: 'aboveBar',
            shape: 'arrowDown',
            color: color('var(--negative)'),
            text: '卖' + d.sells,
          })
        if (d.other)
          dots.push({
            time: d.date,
            position: 'aboveBar',
            shape: 'circle',
            color: color('var(--primary)'),
            text: '调' + d.other,
          })
        return dots
      })
    createSeriesMarkers(nav, marks(days.filter((d) => d.nav != null)))
    createSeriesMarkers(noNav, marks(days.filter((d) => d.nav == null)))
    chart.panes()[0].setStretchFactor(2.6)
    chart.panes()[1].setStretchFactor(1)
    chart.subscribeCrosshairMove((e) => {
      if (e.time && e.sourceEvent) onInspect(timeKey(e.time))
    })
    chart.subscribeClick((e) => {
      if (e.time) onPin(timeKey(e.time))
    })
    const navSelection = createSeriesMarkers(nav, [])
    const cashSelection = createSeriesMarkers(noNav, [])
    selectDate.current = (date) => {
      const row = days.find((d) => d.date === date)
      const label: SeriesMarker<Time>[] = row
        ? [{ time: row.date, position: 'inBar', shape: 'circle', color: color('var(--primary)'), size: 0.85 }]
        : []
      navSelection.setMarkers(row?.nav != null ? label : [])
      cashSelection.setMarkers(row && row.nav == null ? label : [])
      if (row?.nav != null) chart.setCrosshairPosition(row.nav, row.date, nav)
      else if (row?.net != null) chart.setCrosshairPosition(row.net, row.date, bars)
      else chart.clearCrosshairPosition()
    }
    chart.timeScale().fitContent()
    return () => {
      selectDate.current = null
      chart.remove()
    }
  }, [days, mode, onInspect, onPin])
  useEffect(() => {
    selectDate.current?.(pinnedDate)
  }, [pinnedDate, days, mode])
  return (
    <section
      ref={host}
      aria-label="同一日期的基金单位净值、达人净买入及买卖标记"
      className="figure h-80 w-full min-w-0 text-xs"
    />
  )
}
