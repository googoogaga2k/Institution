import {fetchSession} from './api'
import {session} from './session'

/** 导出与页面同口径的行：列头由页面传入，避免与服务端定义漂移 */
export async function exportCsv(filename: string, header: string[], rows: Array<Array<string | number>>) {
  const active = session.get()
  try {
    if (!active) throw new Error()
    const current = await fetchSession(active.token)
    if (!current.export || current.id !== active.account.id || current.customerId !== active.account.customerId
      || current.market !== active.account.market || current.role !== active.account.role
      || !active.account.products.every(share=>current.products.includes(share)) || session.get()?.token!==active.token) throw new Error()
  } catch {
    window.alert('导出权限已变化或无法校验，请刷新页面后重试。')
    return
  }
  const escape = (value: string | number) => {
    const text = typeof value === 'string' && /^[=+@\t\r-]/.test(value) && !/^[+-]?\d+(\.\d+)?$/.test(value) ? "'"+value : String(value ?? '')
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const body = [header, ...rows].map(row => row.map(escape).join(',')).join('\n')
  const blob = new Blob([`\ufeff${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
