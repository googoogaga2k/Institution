import { useLayoutEffect, useRef, useState } from 'react'
import { createChart, type IPanePrimitive, type Time } from 'lightweight-charts'
import { DataPlaceholder } from '@/components/data-state'
import { useColorMode } from '@/lib/appearance'
import { chartColors, chartOptions } from '../time-series/presentation'

export type Mark = { id: string; text: string; path: Path2D; stroke?: boolean }
export type Plot = {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  marks: Mark[]
  showEmpty: () => void
  color: ReturnType<typeof chartColors>
  ink: string
  grid: string
  palette: string[]
  text: (label: string, x: number, y: number, align?: CanvasTextAlign, width?: number) => void
  shape: (path: Path2D, fill: string | CanvasGradient, id?: string, text?: string, stroke?: boolean) => void
}
export type Painter = (plot: Plot) => void

/** 坐标由图型定义，像素比、重绘与销毁由 TradingView 的 pane 生命周期管理。 */
export function PaneSurface({
  label,
  height = 240,
  paint,
  onInspect,
  onSelect,
  interactive = true,
  className,
}: {
  label: string
  height?: number
  paint: Painter
  onInspect?: (id: string) => void
  onSelect?: (id: string) => void
  interactive?: boolean
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const marks = useRef<Mark[]>([])
  const request = useRef<() => void>(() => {})
  const painter = useRef(paint)
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(false)
  const cursor = useRef(-1)
  const mode = useColorMode()
  useLayoutEffect(() => {
    painter.current = paint
    request.current()
  }, [paint])
  useLayoutEffect(() => {
    const node = host.current
    if (!node) return
    const options = chartOptions(node, false, false, true)
    const chart = createChart(node, {
      ...options,
      layout: { ...options.layout, panes: { enableResize: false } },
      rightPriceScale: { visible: false },
      leftPriceScale: { visible: false },
      timeScale: { visible: false },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { vertLine: { visible: false }, horzLine: { visible: false } },
    })
    const color = chartColors(node)
    const ink = color('var(--muted-foreground)'),
      grid = color('var(--foreground)', 0.09)
    const palette = [
      '--trend-area-line',
      '--chart-1',
      '--chart-2',
      '--chart-4',
      '--secondary',
      '--muted-foreground',
    ].map((t) => color('var(' + t + ')'))
    const pane = chart.panes()[0]
    const primitive: IPanePrimitive<Time> = {
      attached: ({ requestUpdate }) => {
        request.current = requestUpdate
      },
      paneViews: () => [
        {
          zOrder: () => 'normal',
          renderer: () => ({
            draw: (target) =>
              target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
                const list: Mark[] = []
                let noValues = false
                ctx.save()
                ctx.font = options.layout!.fontSize + 'px ' + options.layout!.fontFamily
                ctx.textBaseline = 'middle'
                painter.current({
                  ctx,
                  w: mediaSize.width,
                  h: mediaSize.height,
                  marks: list,
                  showEmpty: () => { noValues = true },
                  color,
                  ink,
                  grid,
                  palette,
                  text: (s, x, y, align = 'left', width) => {
                    ctx.fillStyle = ink
                    ctx.textAlign = align
                    ctx.fillText(s, x, y, width)
                  },
                  shape: (path, fill, id, text, stroke = false) => {
                    if (stroke) {
                      ctx.strokeStyle = fill
                      ctx.stroke(path)
                    } else {
                      ctx.fillStyle = fill
                      ctx.fill(path, 'evenodd')
                    }
                    if (id !== undefined && text !== undefined) list.push({ id, text, path, stroke })
                  },
                })
                ctx.restore()
                marks.current = list
                setEmpty(noValues)
              }),
          }),
        },
      ],
    }
    pane.attachPrimitive(primitive)
    return () => {
      request.current = () => {}
      marks.current = []
      chart.remove()
    }
  }, [mode])
  function inspect(index: number, x: number, y: number) {
    cursor.current = index
    const mark = marks.current[index]
    if (mark) {
      setTip({ text: mark.text, x, y })
      onInspect?.(mark.id)
    } else setTip(null)
  }
  function hit(e: React.PointerEvent | React.MouseEvent) {
    const box = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - box.left,
      y = e.clientY - box.top
    const ctx = host.current?.querySelector('canvas')?.getContext('2d')
    if (!ctx) return -1
    ctx.save()
    ctx.resetTransform()
    ctx.lineWidth = 9
    let i = marks.current.length - 1
    for (; i >= 0; i--) {
      const m = marks.current[i]
      if (m.stroke ? ctx.isPointInStroke(m.path, x, y) : ctx.isPointInPath(m.path, x, y, 'evenodd')) break
    }
    ctx.restore()
    inspect(i, x, y)
    return i
  }
  return (
    <section
      aria-label={label}
      className={'relative w-full min-w-0 ' + (className ?? '')}
      tabIndex={interactive && !empty ? 0 : undefined}
      onPointerMove={interactive ? hit : undefined}
      onPointerLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
      onClick={
        interactive
          ? (e) => {
              const i = hit(e)
              if (i >= 0) onSelect?.(marks.current[i].id)
            }
          : undefined
      }
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setTip(null)
          return
        }
        if (!interactive || !marks.current.length) return
        if (e.key === 'Enter' && marks.current[cursor.current]) onSelect?.(marks.current[cursor.current].id)
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
        e.preventDefault()
        const n = marks.current.length
        const i =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : Math.max(0, Math.min(n - 1, cursor.current + (e.key === 'ArrowRight' ? 1 : -1)))
        inspect(i, 8, 8)
      }}
    >
      <div aria-hidden ref={host} className="figure text-xs" style={{ height }} />
      {empty && <section className="pointer-events-none absolute inset-0 grid place-content-center"><DataPlaceholder size={height < 80 ? 'inline' : 'compact'} title="暂无可绘制数据"/></section>}
      {!empty && tip && (
        <output
          className="pointer-events-none absolute z-10 max-w-full rounded bg-foreground px-2 py-1 text-xs text-background shadow-sm"
          style={{
            left: tip.x > (host.current?.clientWidth ?? 0) / 2 ? undefined : tip.x,
            right:
              tip.x > (host.current?.clientWidth ?? 0) / 2
                ? Math.max(0, (host.current?.clientWidth ?? 0) - tip.x)
                : undefined,
            top: Math.max(0, Math.min(height - 24, tip.y + 6)),
          }}
        >
          {tip.text}
        </output>
      )}
    </section>
  )
}
