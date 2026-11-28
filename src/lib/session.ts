/**
 * 机构端 PC 会话与 token 生命周期。
 *
 * - 记住登录：会话落 localStorage（跨浏览器重启）；不记住：落 sessionStorage（关闭标签页即失效）。
 * - 到期前静默续期（并发只发一次），到期或后端 401 立即作废并广播，界面退回登录页。
 * - 多标签页通过 storage 事件同步登录、续期与退出；账号名单独记住，不含任何凭证。
 *
 * token 由后端签发（Bearer），账号属于 lktc_party_user（绑定 lktc_customer），
 * 前端不据此自行判断权限。
 */
import { ApiError, UNAUTHORIZED_EVENT, fetchSession, login, logout, refreshToken, type PortalAccount } from '@/lib/api'

export type Session = {
  token: string
  expiresAt: number
  account: PortalAccount
  remember: boolean
}

const KEY = 'lktc.institution.session'
const ACCOUNT_KEY = 'lktc.institution.last-account'
const REDIRECT_KEY = 'lktc.institution.redirect'
/** 距到期不足 5 分钟开始续期；窗口重新可见时补一次，避免休眠后定时器漂移 */
const REFRESH_AHEAD = 5 * 60 * 1000
const REDIRECT_TTL = 30 * 60 * 1000
const MAX_TIMER = 2_147_483_647

/** 会话被动失效（401 / 到期 / 其它标签退出）时广播，由应用入口负责退回登录页。 */
export const SESSION_EXPIRED_EVENT = 'portal:session-expired'

const listeners = new Set<() => void>()

function parse(raw: string | null): Session | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Session
    if (!value?.token || !value?.account || typeof value.remember !== 'boolean') return null
    if (typeof value.expiresAt !== 'number' || value.expiresAt <= Date.now()) return null
    return value
  } catch {
    return null
  }
}

function storeFor(remember: boolean): Storage {
  return remember ? localStorage : sessionStorage
}

/** 优先读当前会话所在的存储，再兜底另一侧（旧原型会话因缺 remember 自动失效）。 */
function read(): Session | null {
  try {
    const primary = storeFor(current?.remember ?? true)
    const secondary = storeFor(!(current?.remember ?? true))
    return parse(primary.getItem(KEY)) ?? parse(secondary.getItem(KEY))
  } catch {
    return null
  }
}

let current: Session | null = null
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let expireTimer: ReturnType<typeof setTimeout> | undefined
let refreshing: Promise<boolean> | undefined

function emit() {
  for (const fn of listeners) fn()
}

function arm(next: Session | null) {
  if (refreshTimer) clearTimeout(refreshTimer)
  if (expireTimer) clearTimeout(expireTimer)
  refreshTimer = undefined
  expireTimer = undefined
  if (!next) return

  const remaining = next.expiresAt - Date.now()
  expireTimer = setTimeout(() => write(null), Math.max(0, Math.min(remaining, MAX_TIMER)))
  // 会话本身短于两个续期窗口时不续期，否则会陷入「续期 → 立刻又该续期」的循环
  if (remaining > REFRESH_AHEAD * 2) {
    refreshTimer = setTimeout(() => void refreshSession(), Math.min(remaining - REFRESH_AHEAD, MAX_TIMER))
  }
}

/** silent 用于主动退出：已由界面自行跳转，不要再广播一次「会话失效」。 */
function write(next: Session | null, silent = false) {
  const previous = current
  const hadSession = Boolean(previous)
  current = next
  try {
    if (!next) {
      localStorage.removeItem(KEY)
      sessionStorage.removeItem(KEY)
    } else {
      const target = storeFor(next.remember)
      const previousStore = storeFor(previous?.remember ?? true)
      if (target !== previousStore) previousStore.removeItem(KEY)
      target.setItem(KEY, JSON.stringify(next))
    }
  } catch {
    // 隐私模式下存储不可用：内存态仍有效，只是不跨刷新
  }
  arm(next)
  emit()
  if (!next && hadSession && !silent && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
}

/** 静默续期：并发只发一次请求；401 由 api 层广播统一作废，网络抖动保留会话。 */
function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing
  const snapshot = session.get()
  if (!snapshot) return Promise.resolve(false)
  refreshing = (async () => {
    try {
      const result = await refreshToken(snapshot.token, snapshot.remember)
      // 复核期间已经退出或换账号登录，就不要把旧会话写回来
      if (current?.token !== snapshot.token) return Boolean(session.get())
      write({
        token: result.token,
        expiresAt: Date.now() + result.expiresIn * 1000,
        account: result.account,
        remember: snapshot.remember,
      })
      return true
    } catch {
      return Boolean(session.get())
    } finally {
      refreshing = undefined
    }
  })()
  return refreshing
}

export const session = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  /** 纯读：过期即视为未登录，但不在这里写存储，避免渲染期产生副作用。 */
  get: () => (current && current.expiresAt > Date.now() ? current : null),
}

/** 记住上次登录的账号名（不含凭证），下次打开自动回填。 */
export function lastAccount(): string {
  try {
    return localStorage.getItem(ACCOUNT_KEY) ?? ''
  } catch {
    return ''
  }
}

/** 被守卫或会话失效踢回登录页时记下原地址，登录后原路返回。 */
export function rememberRedirect(path: string) {
  try {
    sessionStorage.setItem(REDIRECT_KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // 退回默认落地页
  }
}

/** 只接受 30 分钟内的站内绝对路径，避免陈旧回跳与开放重定向。 */
export function takeRedirect(): string | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(REDIRECT_KEY)
    sessionStorage.removeItem(REDIRECT_KEY)
  } catch {
    return null
  }
  if (!raw) return null
  try {
    const { path, at } = JSON.parse(raw) as { path?: string; at?: number }
    if (typeof path !== 'string' || typeof at !== 'number') return null
    if (Date.now() - at > REDIRECT_TTL) return null
    const base = import.meta.env.BASE_URL
    if (!path.startsWith(base) || path.startsWith('//') || path.startsWith(`${base}sign-in`)) return null
    return path
  } catch {
    return null
  }
}

export async function signIn(username: string, password: string, remember: boolean) {
  const result = await login(username, password, remember)
  write({
    token: result.token,
    expiresAt: Date.now() + result.expiresIn * 1000,
    account: result.account,
    remember,
  })
  try {
    localStorage.setItem(ACCOUNT_KEY, username)
  } catch {
    // 不影响本次登录
  }
}

/** 应用启动时调用：临近过期先续期，否则向后端复核账号是否仍可用。 */
export async function restore(): Promise<boolean> {
  const snapshot = session.get()
  if (!snapshot) return false
  if (snapshot.expiresAt - Date.now() < REFRESH_AHEAD * 2) return refreshSession()
  try {
    const account = await fetchSession(snapshot.token)
    if (current?.token === snapshot.token) write({ ...snapshot, account })
    return Boolean(session.get())
  } catch (error) {
    // 只有明确的鉴权失败才作废登录态；断网时保留，用户可继续看已缓存内容
    if (error instanceof ApiError && error.status === 401) write(null)
    return Boolean(session.get())
  }
}

export async function signOut() {
  const token = current?.token
  write(null, true)
  if (!token) return
  try {
    await logout(token)
  } catch {
    // 服务端会话已失效也要清本地态，否则界面停在「看似已登录」
  }
}

if (typeof window !== 'undefined') {
  const cached = read()
  if (cached) write(cached)

  window.addEventListener(UNAUTHORIZED_EVENT, () => write(null))

  // 其它标签页登录 / 续期 / 退出时同步（localStorage 跨标签；sessionStorage 本就按标签隔离）
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return
    const next = read()
    if (next?.token === current?.token && next?.expiresAt === current?.expiresAt && JSON.stringify(next?.account) === JSON.stringify(current?.account)) return
    const hadSession = Boolean(current)
    current = next
    arm(next)
    emit()
    if (!next && hadSession) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    const snapshot = session.get()
    if (snapshot) void restore()
  })
}
