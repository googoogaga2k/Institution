import type { OrderRow } from './requirement-api'

export const queueNames = { confirm: '待我确认', released: '最新交付', due: '近期到期' } as const
export type QueueName = keyof typeof queueNames
export type QueueEntry = { id: string; version?: string; title: string; context: string; date: string }

export function activeCommission(status: string) {
  return status !== 'closed' && status !== 'delivered'
}

export function nextHandler(status: string) {
  return ({ pending: '等商务受理', making: '运营制作中', revising: '等运营改稿', awaiting_confirmation: '等客户确认',
    awaiting_publication: '等运营登记发布', delivered: '稿件已交付', closed: '已关闭' } as Record<string,string>)[status] ?? '查看委托'
}

export const monthlyStages = [
  { key: 'month-pending', label: '待受理', statuses: ['pending'] },
  { key: 'month-working', label: '处理中', statuses: ['making', 'revising', 'awaiting_confirmation', 'awaiting_publication'] },
  { key: 'month-delivered', label: '已交付', statuses: ['delivered'] },
]

export function monthlyOrders(orders: OrderRow[], key: string | undefined, now = new Date()) {
  const stage = monthlyStages.find(item => item.key === key)
  if (!stage) return orders
  const month = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit'}).format(now)
  return orders.filter(row => row.request.deadline?.startsWith(month) && stage.statuses.includes(row.status))
}

export function commissionQueues(orders: OrderRow[], now = new Date()) {
  const calendar = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit'})
  const today = calendar.format(now)
  const end = calendar.format(new Date(now.getTime() + 6 * 86400000))
  const result: Record<QueueName, QueueEntry[]> = {confirm:[], released:[], due:[]}
  for (const {request, status, pending, released} of orders) {
    const base = {id:request.id, title:request.title}
    for (const item of pending) result.confirm.push({...base, version:item.versionId, title:item.title || request.title,
      context:request.title, date:request.deadline || ''})
    for (const item of released) if (item.visibleAt) result.released.push({...base, version:item.versionId,
      title:item.title || request.title, context:request.title, date:item.visibleAt})
    if (activeCommission(status) && request.deadline && request.deadline <= end) result.due.push({...base,
      context:(request.deadline < today ? '已逾期 · ' : '') + nextHandler(status), date:request.deadline})
  }
  result.confirm.sort((a,b)=>(a.date || '9999').localeCompare(b.date || '9999'))
  result.released.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
  result.due.sort((a,b)=>a.date.localeCompare(b.date))
  return result
}
