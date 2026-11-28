import type { Time, UTCTimestamp } from 'lightweight-charts'

export type ChartTime = string | UTCTimestamp

export type ChartMarker = {
  key: string
  position: 'above' | 'below' | 'point'
  color: string
  description: string
  label?: string
}

export type ChartPoint = {
  time: ChartTime
  value: number | null
  label?: string
  markers?: readonly ChartMarker[]
}

export type ChartSeries = {
  key: string
  label: string
  kind: 'area' | 'line' | 'histogram' | 'baseline'
  color: string
  negativeColor?: string
  dashed?: boolean
  /** 披露序列连接相邻实测点，空白日期的读数仍为空。 */
  disclosedPoints?: boolean
  lineWidth?: 1 | 2 | 3 | 4
  values: readonly (number | null)[]
}

export function timeKey(time: Time) {
  if (typeof time !== 'object') return String(time)
  return `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`
}

export function finiteValue(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function formatTime(time: ChartTime) {
  if (typeof time === 'string') return time
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' })
    .format(time * 1000)
}
