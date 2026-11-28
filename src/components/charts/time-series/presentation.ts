import { ColorType, CrosshairMode, LineStyle, type ChartOptions, type DeepPartial, type IChartApi, type IPanePrimitive, type IPanePrimitivePaneView, type Time } from 'lightweight-charts'

export function chartColors(host: HTMLElement) {
  const styles = getComputedStyle(host)
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ink = canvas.getContext('2d', { willReadFrequently: true })
  const cache = new Map<string, string>()
  return (token: string, opacity = 1) => {
    const key = `${token}:${opacity}`
    const cached = cache.get(key)
    if (cached) return cached
    const color = token.startsWith('var(') ? styles.getPropertyValue(token.slice(4, -1)).trim() : token
    if (!ink) return color
    ink.clearRect(0, 0, 1, 1)
    ink.fillStyle = 'rgb(0 0 0)'
    ink.fillStyle = color
    ink.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = ink.getImageData(0, 0, 1, 1).data
    const resolved = `rgba(${r}, ${g}, ${b}, ${a / 255 * opacity})`
    cache.set(key, resolved)
    return resolved
  }
}

export function chartOptions(host: HTMLElement, zoom: boolean, timeVisible: boolean, summary: boolean, dashboard = false, compact = false, interactive = true): DeepPartial<ChartOptions> {
  const color = chartColors(host)
  const font = getComputedStyle(host)
  const axisInk = color('var(--foreground)', 0.56)
  const crosshair = color('var(--foreground)', 0.35)
  const readout = color('var(--foreground)')
  return {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      fontFamily: font.fontFamily,
      fontSize: parseFloat(font.fontSize),
      textColor: axisInk,
      attributionLogo: false,
    },
    crosshair: {
      mode: CrosshairMode.Magnet,
      vertLine: { visible: interactive, labelVisible: !compact, color: crosshair, style: LineStyle.Solid, width: 1, labelBackgroundColor: readout },
      horzLine: { visible: interactive && !summary, labelVisible: !summary && !compact, color: crosshair, style: LineStyle.Dashed, width: 1, labelBackgroundColor: readout },
    },
    grid: { vertLines: { visible: false }, horzLines: { visible: dashboard || !summary, color: color('var(--foreground)', 0.06) } },
    timeScale: { visible: !compact, timeVisible, secondsVisible: false, borderVisible: false, fixLeftEdge: true, fixRightEdge: true, rightOffsetPixels: 4 },
    leftPriceScale: { visible: dashboard, borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.08 } },
    rightPriceScale: { visible: !dashboard && !compact, borderVisible: false, minimumWidth: 62, scaleMargins: { top: 0.11, bottom: 0.11 } },
    handleScroll: zoom ? { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false } : false,
    handleScale: zoom ? { mouseWheel: false, pinch: true, axisPressedMouseMove: true, axisDoubleClickReset: true } : false,
    localization: { locale: 'zh-CN', dateFormat: 'yyyy-MM-dd' },
  }
}

export function rangeShade(chart: IChartApi, from: Time, to: Time, color: string): IPanePrimitive<Time> {
  const views: IPanePrimitivePaneView[] = [{
    zOrder: () => 'bottom',
    renderer: () => ({
      draw: () => {},
      drawBackground: target => target.useMediaCoordinateSpace(({ context, mediaSize }) => {
        const x1 = chart.timeScale().timeToCoordinate(from)
        const x2 = chart.timeScale().timeToCoordinate(to)
        if (x1 === null || x2 === null) return
        context.fillStyle = color
        context.fillRect(x1, 0, x2 - x1, mediaSize.height)
      }),
    }),
  }]
  return { paneViews: () => views }
}

/** 仅改变绘图区透明度，坐标、曲线与光标始终可读。 */
export function animatePlot(chart: IChartApi) {
  const row = chart.panes()[0]?.getHTMLElement()
  const plot = row instanceof HTMLTableRowElement ? row.cells.item(1) : null
  return plot?.animate([{ opacity: 0.86 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })
}
