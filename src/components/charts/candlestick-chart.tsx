import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CandlestickSeries, createChart } from 'lightweight-charts'
import { useColorMode } from '@/lib/appearance'
import { DataPlaceholder } from '@/components/data-state'
import { timeKey } from './time-series/model'
import { chartColors, chartOptions } from './time-series/presentation'

export type Candle = { time: string; open: number; high: number; low: number; close: number }
export function CandlestickChart({
  label,
  data,
  height = 320,
}: {
  label: string
  data: readonly Candle[]
  height?: number
}) {
  const host = useRef<HTMLDivElement>(null),
    mode = useColorMode()
  const [selected, setSelected] = useState<string>()
  const rows = useMemo(() => {
    const valid = data.filter(
      (d) =>
        /^\d{4}-\d{2}-\d{2}$/.test(d.time) &&
        Number.isFinite(Date.parse(d.time)) &&
        new Date(d.time).toISOString().slice(0, 10) === d.time &&
        [d.open, d.close, d.low, d.high].every(Number.isFinite) &&
        d.low <= Math.min(d.open, d.close) &&
        d.high >= Math.max(d.open, d.close),
    )
    return [...new Map(valid.map((d) => [d.time, d])).values()].sort((a, b) => a.time.localeCompare(b.time))
  }, [data])
  useLayoutEffect(() => {
    if (!host.current || !rows.length) return
    const node = host.current,
      color = chartColors(node),
      up = color('var(--positive)'),
      down = color('var(--negative)')
    const chart = createChart(node, chartOptions(node, true, false, false))
    const series = chart.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: down,
      borderVisible: false,
      priceLineVisible: false,
    })
    series.setData(rows)
    chart.timeScale().fitContent()
    chart.subscribeCrosshairMove((e) => setSelected(e.time === undefined ? undefined : timeKey(e.time)))
    return () => chart.remove()
  }, [rows, mode])
  if (!rows.length) return <DataPlaceholder title="暂无有效开高低收数据" />
  const index = rows.findIndex((r) => r.time === selected),
    i = index < 0 ? rows.length - 1 : index,
    d = rows[i]
  return (
    <figure
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        setSelected(rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))].time)
      }}
    >
      <figcaption className="flex flex-wrap gap-3 text-xs tabular-nums">
        <time>{d.time}</time>开 {d.open}　高 {d.high}　低 {d.low}　收 {d.close}
      </figcaption>
      <div ref={host} className="figure text-xs" style={{ height }} />
    </figure>
  )
}
