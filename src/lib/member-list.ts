import { session } from './session'

/** 浏览器中的业务选择属于当前机构成员。旧全局键没有所有者，不能导入某个账号。 */
export function memberList<T>(name: string, valid: (item: unknown) => item is T, limit: number) {
  function memberKey() {
    const account = session.get()?.account
    return account?.tenantId && account.customerId && account.id
      ? JSON.stringify([name, account.tenantId, account.customerId, account.id]) : null
  }
  function read(key: string | null): T[] {
    if (!key) return []
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(value) ? value.filter(valid).slice(0, limit) : []
    } catch { return [] }
  }
  const listeners = new Set<() => void>()
  let key = memberKey()
  let items = read(key)
  const notify = () => listeners.forEach(listener => listener())
  session.subscribe(() => {
    const next = memberKey()
    if (next === key) return
    key = next
    items = read(key)
    notify()
  })
  if (typeof window !== 'undefined') window.addEventListener('storage', event => {
    if (!key || event.storageArea !== localStorage || (event.key !== null && event.key !== key)) return
    items = read(key)
    notify()
  })
  return {
    get: () => items,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    set(next: T[]) {
      if (!key || key !== memberKey()) return
      items = next.slice(0, limit)
      try { localStorage.setItem(key, JSON.stringify(items)) } catch { /* 当前会话仍可使用 */ }
      notify()
    },
  }
}
