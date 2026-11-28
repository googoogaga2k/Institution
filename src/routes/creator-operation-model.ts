import type { CreatorFeed, Operation } from '@/lib/creator-api'
import { numeric } from '@/lib/fund-operations'

export const operationActions = [
  { value: 'buy', label: '主动买入' },
  { value: 'auto_invest', label: '定投' },
  { value: 'sell', label: '卖出' },
  { value: 'convert', label: '转换' },
] as const

export type OperationAction = (typeof operationActions)[number]['value']
export type OperationFilter = 'all' | OperationAction

export function operationAction(row: Operation): OperationAction | null {
  // type=plan 是接口的定投分类。只有原始标签明确标记定投时才补充分组，缺标识的买入沿用接口分类。
  if (row.type === 'plan' || row.type === 'auto_invest'
    || ((row.type === 'buy' || !row.type) && /定投|auto[_\s-]?invest/i.test(row.rawType ?? ''))) return 'auto_invest'
  return row.type === 'buy' || row.type === 'sell' || row.type === 'convert' ? row.type : null
}

export function operationStatus(row: Operation) {
  const text = row.rawType ?? ''
  if (/撤/.test(text)) return '已撤销'
  if (/失败/.test(text)) return '失败'
  if (row.pending || /待确认|确认中|转换中/.test(text)) return '待确认'
  return '已确认'
}

export function operationWindowRows(feed: CreatorFeed | undefined, footprints: Operation[]) {
  if (!feed) return []
  const { from, through, rows } = feed
  if (!from || !through) return rows
  const seen = new Set(rows.map(row => row.id))
  const pending = footprints.filter(row => {
    // 流水接口返回确认记录，档案足迹补充同窗口内尚待确认的记录；共用交易 ID，确认结果优先。
    if (!row.date || row.date < from || row.date > through || seen.has(row.id) || operationStatus(row) !== '待确认') return false
    seen.add(row.id)
    return true
  })
  return [...rows, ...pending]
}

export function filterOperationRows(rows: Operation[], action: OperationFilter, hideAutoInvest: boolean, query: string) {
  const term = query.trim().normalize('NFKC').toLowerCase()
  return rows.filter(row => {
    const kind = operationAction(row)
    return (!hideAutoInvest || kind !== 'auto_invest') && (action === 'all' || kind === action)
      && (!term || [row.fundName, row.fundCode, row.targetFundName, row.targetFundCode]
        .some(field => field?.normalize('NFKC').toLowerCase().includes(term)))
  })
}

function sumOperationAmounts(rows: Operation[]): number | null {
  let cents = 0
  for (const row of rows) {
    // 转换金额只取一端。缺少金额时合计不完整，沿用页面的缺失值占位。
    const value = numeric(row.amount) ?? (operationAction(row) === 'convert' ? numeric(row.targetAmount) : null)
    if (value == null) return null
    cents += Math.round(Math.abs(value) * 100)
  }
  return cents / 100
}

export function confirmedAmount(rows: Operation[], buysOnly = false): number | null {
  const relevant = buysOnly ? rows.filter(row => {
    const kind = operationAction(row)
    return kind === 'buy' || kind === 'auto_invest'
  }) : rows
  const confirmed = relevant.filter(row => operationStatus(row) === '已确认')
  return relevant.length && !confirmed.length ? null : sumOperationAmounts(confirmed)
}

const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const calendarDate = (date: string) => new Date(date + 'T00:00:00Z')

export function dayLabel(date: string) {
  return `${date}（${weekdays[calendarDate(date).getUTCDay()]}）`
}

export function operationDates(from: string | null, through: string | null) {
  if (!from || !through || from > through) return []
  const day = calendarDate(from)
  const end = calendarDate(through)
  if (!Number.isFinite(day.getTime()) || !Number.isFinite(end.getTime())) return []
  const dates: string[] = []
  for (; day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    dates.push(day.toISOString().slice(0, 10))
  }
  return dates
}

export function operationsByDate(rows: Operation[]) {
  const dates = new Map<string, Operation[]>()
  for (const row of rows) {
    if (!row.date) continue
    const day = dates.get(row.date)
    if (day) day.push(row)
    else dates.set(row.date, [row])
  }
  return dates
}
