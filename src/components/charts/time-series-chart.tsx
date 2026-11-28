import { Button } from '@/components/ui/button'
import { createChart, LineSeries, type IChartApi, type MouseEventParams, type Time } from 'lightweight-charts'
import { useReducedMotion } from 'motion/react'
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { DataPlaceholder } from '@/components/data-state'
import { useColorMode } from '@/lib/appearance'
import { num } from '@/lib/format'
import { cn } from '@/lib/utils'
import { finiteValue, formatTime, timeKey, type ChartPoint, type ChartSeries } from './time-series/model'
import { animatePlot, chartColors, chartOptions, rangeShade } from './time-series/presentation'
import { addChartSeries, type RenderedSeries } from './time-series/series'
import { ChartReadout } from './xy/readout'

type Readout = { index: number; x: number; y: number }
const formatNumber = (value: number) => num(value, 2)

type TimeSeriesChartProps = {
  points: readonly ChartPoint[]
  series: readonly ChartSeries[]
  label: string
  formatValue?: (value: number) => string
  formatAxisValue?: (value: number) => string
  height?: number
  zoom?: boolean
  summary?: boolean
  dashboard?: boolean
  compact?: boolean
  interactive?: boolean
  /** 周期或口径切换时重放绘图区动效。 */
  transitionKey?: string
  highlight?: { from: number; to: number }
  className?: string
}

/** 基金时序图共用时间轴、缩放、吸附、键盘读点和同日多序列浮签。 */
export function TimeSeriesChart({
  points, series, label, formatValue = formatNumber, formatAxisValue = formatValue,
  height = 288, zoom = false, summary = false, dashboard = false, compact = false, interactive = true, transitionKey, highlight, className,
}: TimeSeriesChartProps) {
  const hostRef = useRef<HTMLElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const rendered = useRef<RenderedSeries[]>([])
  const visibleKeys = useRef<string[]>([])
  const pointLookup = useRef({ points, indices: new Map<string, number>() })
  const lastDomain = useRef<string | null>(null)
  const readoutId = useId()
  const [hidden, setHidden] = useState<string[]>([])
  const [selection, setSelection] = useState<Readout | null>(null)
  const hoverReadout = useRef<Readout | null>(null)
  const [keyboardIndex, setKeyboardIndex] = useState<number | null>(null)
  const reducedMotion = useReducedMotion()
  const mode = useColorMode()
  const hasData = series.some(line => line.values.some(value => finiteValue(value) !== null))
  const visible = series.filter(line => !hidden.includes(line.key))
  const activeSeries = visible.length ? visible : series.slice(0, 1)
  const activeKeys = activeSeries.map(line => line.key).join('\0')
  const firstTime = points[0]?.time
  const lastTime = points.at(-1)?.time
  const domain = `${transitionKey ?? ''}:${firstTime}:${lastTime}:${points.length}`

  const timeData = useMemo(() => {
    // 库要求时间严格递增。按时间排序，并把重复日的最新一条与各系列同步对齐。
    const getTime = (point: ChartPoint) => typeof point.time === 'string' ? Date.parse(point.time) / 1000 : point.time
    const indexByTime = new Map<number, number>()
    points.forEach((point, index) => {
      const time = getTime(point)
      if (Number.isFinite(time)) indexByTime.set(time, index)
    })
    const order = [...indexByTime].sort(([a], [b]) => a - b).map(([, index]) => index)
    const sorted = order.map(index => points[index])
    return { points: sorted, order, indices: new Map(sorted.map(({ time }, index) => [timeKey(time), index])) }
  }, [points])

  const drawable = hasData && timeData.points.length > 0
  const timeVisible = typeof timeData.points[0]?.time === 'number'
  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host || !drawable) return
    const chart = createChart(host, chartOptions(host, zoom, timeVisible, summary, dashboard, compact, interactive))
    chartRef.current = chart
    const onMove = (event: MouseEventParams<Time>) => {
      if (!interactive || !event.sourceEvent) return
      const index = event.time === undefined ? undefined : pointLookup.current.indices.get(timeKey(event.time))
      const pointer = event.point
      if (!pointer || index === undefined) {
        hoverReadout.current = null
        setSelection(null)
        return
      }
      const point = pointLookup.current.points[index]
      const x = chart.timeScale().timeToCoordinate(point.time)
      // 跟随当前磁吸线的高度。多条线同日靠近时，浮签和右轴显示同一个落点。
      const y = rendered.current.reduce((nearest, line) => {
        if (!visibleKeys.current.includes(line.series.key)) return nearest
        const value = finiteValue(line.series.values[index])
        const coordinate = value === null ? null : line.api[0]?.priceToCoordinate(value)
        if (coordinate == null) return nearest
        return nearest === null || Math.abs(coordinate - pointer.y) < Math.abs(nearest - pointer.y)
          ? coordinate : nearest
      }, null as number | null) ?? pointer.y
      const previous = hoverReadout.current
      if (x === null || previous?.index === index && previous.x === x && previous.y === y) return
      const reading = { index, x, y }
      hoverReadout.current = reading
      // 鼠标事件与画布的下一帧同批提交，避免扫图时轴标签领先于浮签日期。
      flushSync(() => setSelection(reading))
    }
    chart.subscribeCrosshairMove(onMove)
    return () => {
      chart.unsubscribeCrosshairMove(onMove)
      chart.remove()
      chartRef.current = null
      rendered.current = []
      lastDomain.current = null
    }
  }, [drawable, zoom, timeVisible, summary, dashboard, compact, interactive])

  useLayoutEffect(() => {
    const chart = chartRef.current
    const host = hostRef.current
    if (!chart || !host) return
    chart.applyOptions(chartOptions(host, zoom, timeVisible, summary, dashboard, compact, interactive))
    chart.applyOptions({ localization: { priceFormatter: formatAxisValue, tickmarksPriceFormatter: (values: number[]) => values.map(value => formatAxisValue(value)) } })
    pointLookup.current = timeData
    chart.clearCrosshairPosition()
    hoverReadout.current = null
    setSelection(null)
    setKeyboardIndex(null)
    const scale = chart.timeScale()
    const range = lastDomain.current === domain ? scale.getVisibleLogicalRange() : null
    const replay = lastDomain.current !== domain
    lastDomain.current = domain
    const color = chartColors(host)
    // 明确登记所有披露日。净值或基准缺失的日期仍能在横轴上定位。
    const dates = chart.addSeries(LineSeries, { visible: false, priceLineVisible: false, lastValueVisible: false })
    dates.setData(timeData.points.map(({ time }) => ({ time })))
    rendered.current = series.map((line, index) => {
      const aligned = { ...line, values: timeData.order.map(i => line.values[i] ?? null) }
      return { series: aligned, api: addChartSeries(chart, timeData.points, aligned, color, formatAxisValue,
        visibleKeys.current.length === 0 || visibleKeys.current.includes(line.key), index === 0) }
    })
    const from = highlight && points[highlight.from]?.time
    const to = highlight && points[highlight.to]?.time
    const shade = from !== undefined && to !== undefined ? rangeShade(chart, from, to, color('var(--trend-area-line)', 0.1)) : null
    const pane = chart.panes()[0]
    if (shade) pane.attachPrimitive(shade)
    if (series.some(line => line.disclosedPoints) && !zoom) {
      // 保留披露日前后的空白日期；fitContent 会把最后一个有值的日期推到右边界。
      scale.applyOptions({ fixLeftEdge: false, fixRightEdge: false })
      scale.setVisibleLogicalRange({ from: -0.5, to: timeData.points.length - 0.5 })
    } else if (range) scale.setVisibleLogicalRange(range)
    else scale.fitContent()
    let frame = 0
    let animation: Animation | undefined
    if (replay && !reducedMotion) {
      frame = requestAnimationFrame(() => {
        animation = animatePlot(chart)
      })
    }
    return () => {
      cancelAnimationFrame(frame)
      animation?.cancel()
      // 图表卸载的清理可能已处理过同一实例。
      if (chartRef.current !== chart) return
      if (shade) pane.detachPrimitive(shade)
      rendered.current.forEach(line => line.api.forEach(api => chart.removeSeries(api)))
      chart.removeSeries(dates)
      rendered.current = []
    }
  }, [timeData, points, series, formatAxisValue, domain, highlight, zoom, timeVisible, summary, dashboard, compact, interactive, reducedMotion, mode])

  useLayoutEffect(() => {
    visibleKeys.current = activeKeys.split('\0')
    const chart = chartRef.current
    if (!chart) return
    for (const line of rendered.current) {
      const visible = visibleKeys.current.includes(line.series.key)
      line.api.forEach(api => api.applyOptions({ visible }))
    }
    chart.clearCrosshairPosition()
    hoverReadout.current = null
    setSelection(null)
  }, [activeKeys, drawable, series, timeData, formatAxisValue, domain, highlight, zoom, timeVisible, summary, dashboard, compact, interactive, reducedMotion, mode])

  const readings = (index: number) => {
    const original = timeData.order[index]
    return activeSeries.map(line => {
      const value = finiteValue(line.values[original])
      return { ...line, reading: value === null ? '暂无数据' : formatValue(value) }
    })
  }
  const dateLabel = (index: number) => {
    const point = timeData.points[index]
    return point?.label ?? (point ? formatTime(point.time) : '')
  }
  const descriptions = (index: number) => activeSeries.some(line => line.key === series[0]?.key)
    ? timeData.points[index]?.markers?.map(mark => mark.description) ?? []
    : []
  const accessibleReading = (index: number) => [
    dateLabel(index), ...readings(index).map(line => `${line.label} ${line.reading}`), ...descriptions(index),
  ].join('，')
  const selectFromKeyboard = (index: number) => {
    const chart = chartRef.current
    const point = timeData.points[index]
    if (!chart || !point) return
    setKeyboardIndex(index)
    hoverReadout.current = null
    const { height } = chart.paneSize()
    const scale = chart.timeScale()
    const logical = scale.timeToIndex(point.time)
    const range = scale.getVisibleLogicalRange()
    if (logical !== null && range && (logical < range.from || logical > range.to)) {
      const offset = logical < range.from ? logical - range.from : logical - range.to
      scale.setVisibleLogicalRange({ from: range.from + offset, to: range.to + offset })
    }
    const x = scale.timeToCoordinate(point.time)
    const line = rendered.current.find(line => visibleKeys.current.includes(line.series.key)
      && line.api.length && finiteValue(line.series.values[index]) !== null)
    const value = finiteValue(line?.series.values[index])
    const api = line?.api[0]
    if (value === null || !api) chart.clearCrosshairPosition()
    else chart.setCrosshairPosition(value, point.time, api)
    if (x !== null) setSelection({ index, x, y: value === null ? height / 2 : api?.priceToCoordinate(value) ?? height / 2 })
  }
  const closeKeyboard = () => {
    chartRef.current?.clearCrosshairPosition()
    setSelection(null)
  }
  const rows = selection ? readings(selection.index) : []
  const marks = selection ? descriptions(selection.index) : []
  const single = series.length === 1
  const keyboardSample = keyboardIndex ?? timeData.points.length - 1

  return (
    <section className={cn('w-full min-w-0', dashboard && 'flex flex-col', className)} aria-label={label}>
      {!single && drawable && (
        <section aria-label="图表系列" className={cn('flex flex-wrap items-center gap-1', dashboard ? 'order-last gap-x-4 pt-3' : 'pb-1')}>
          {series.map(line => {
            const shown = activeSeries.some(item => item.key === line.key)
            return (
              <Button
                key={line.key}
                variant={shown && !dashboard ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={shown}
                onClick={() => {
                  if (shown && activeSeries.length === 1) return
                  setHidden(keys => (shown ? [...keys, line.key] : keys.filter(key => key !== line.key)))
                }}
              >
                <span className="flex items-center gap-1.5">
                  <svg aria-hidden width={14} height={8}>
                    <line x1={0} x2={14} y1={4} y2={4} stroke={line.color} strokeWidth={2} strokeDasharray={line.dashed ? '4 3' : undefined} />
                  </svg>
                  <span className="truncate text-xs">{line.label}</span>
                </span>
              </Button>
            )
          })}
        </section>
      )}
      <section className="relative isolate min-w-0 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
        <section ref={hostRef} className={cn('figure text-xs', !drawable && 'grid place-content-center')} role={drawable ? 'img' : undefined} aria-label={label} style={{ height: `min(${height / 16}rem, max(14rem, 45dvh))` }} onPointerLeave={() => {
          hoverReadout.current = null
          setSelection(null)
        }}>
          {!drawable && <DataPlaceholder size={height < 80 ? 'inline' : 'compact'} title="暂无可展示的数据" />}
        </section>
        {drawable && interactive && <input type="range" className="sr-only" min={0} max={timeData.points.length - 1} value={keyboardSample}
          aria-label={`${label}，查看各期数值`} aria-valuetext={accessibleReading(keyboardSample)}
          aria-describedby={selection && keyboardIndex !== null ? readoutId : undefined}
          onFocus={() => selectFromKeyboard(keyboardSample)} onBlur={closeKeyboard}
          onChange={event => selectFromKeyboard(Number(event.target.value))}
          onKeyDown={event => { if (event.key === 'Escape') closeKeyboard() }} />}
        <ChartReadout open={selection !== null} id={readoutId} anchorRef={hostRef} x={selection?.x ?? 0} y={selection?.y ?? 0}
          wide={!single} value={single ? rows[0]?.reading : undefined} label={selection ? dateLabel(selection.index) : undefined}>
          {!single && rows.map(line => (
            <span key={line.key} className="flex items-center justify-between gap-3 py-px">
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: line.color }} />
                <span className="truncate text-xs">{line.label}</span>
              </span>
              <span className="tabular shrink-0 text-xs font-semibold">{line.reading}</span>
            </span>
          ))}
          {marks.map((description, index) => <span key={index} className="block text-xs">{description}</span>)}
        </ChartReadout>
      </section>
    </section>
  )
}
