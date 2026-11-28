/**
 * 机构端 PC 与后端通信的唯一通道。
 *
 * /portal/pc/** 由开发服务器代理到后端，生产同域反代即可，不需要前端持有绝对地址。
 * 认证与行情共用这一层：解析 { code, msg, data } 信封（分页接口 TableDataInfo 没有 data，
 * 整个信封即结果）、统一超时 / 错误文案 / 401 广播，避免每个域各写一套 fetch。
 */
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

/** 后端判定未登录时广播，由 session 统一作废本地登录态（避免 api 反向依赖 session）。 */
export const UNAUTHORIZED_EVENT = 'portal:unauthorized'

const AUTH_BASE = '/portal/pc/auth'
const REQUEST_TIMEOUT = 10_000

export type PortalAccount = {
  tenantId: string
  id: string
  username: string
  name: string
  contact: string
  avatar?: string | null
  companyAvatar?: string | null
  companyAlternateAvatar?: string | null
  serviceContact?: string | null
  companyPromotionPageUrl?: string | null
  role: 'market' | 'analyst' | 'review'
  market: boolean
  export: boolean
  products: string[]
  productCodes?: string[]
  customerId: string
  customerName: string
  customerShortName: string
}

export type LoginResult = {
  token: string
  /** 令牌有效期（秒） */
  expiresIn: number
  account: PortalAccount
}

type Envelope<T> = { code: number; msg?: string; data?: T }

export type PcRequestOptions = {
  /** 域前缀，默认认证域 */
  base?: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  params?: Record<string, unknown>
  signal?: AbortSignal
  timeoutMs?: number
  token?: string
}

function buildUrl(base: string, path: string, params?: Record<string, unknown>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `${base}${path}?${query}` : `${base}${path}`
}

export async function pcRequest<T>(path: string, options: PcRequestOptions = {}): Promise<T> {
  if (!navigator.onLine) throw new ApiError('当前离线，请联网后重试', 0)
  const timeout = AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT)
  const external = options.signal
  const signal = external ? AbortSignal.any([external, timeout]) : timeout

  let response: Response
  let payload: Envelope<T> | null = null
  try {
    response = await fetch(buildUrl(options.base ?? AUTH_BASE, path, options.params), {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: {
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal,
    })
    if (response.status !== 204) {
      try {
        payload = (await response.json()) as Envelope<T>
      } catch {
        // 网关错误页等非 JSON 响应，按 HTTP 状态给兜底文案。
        signal.throwIfAborted()
      }
    }
    signal.throwIfAborted()
  } catch (error) {
    if (external?.aborted && signal.reason === external.reason) throw error
    throw new ApiError(timeout.aborted ? '请求超时，请重试' : '无法连接服务，请稍后重试', 0)
  }

  if (response.status === 401 || payload?.code === 401) {
    if (options.base !== '/portal/creator') {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    throw new ApiError(payload?.msg || '登录已失效，请重新登录', 401)
  }
  // DELETE 成功返回 204，没有响应体；不能按「解析失败」处理
  if (response.status === 204) return undefined as T
  if (!response.ok) {
    throw new ApiError(payload?.msg || '服务暂时不可用，请稍后重试', response.status)
  }
  if (!payload || payload.code !== 200) {
    // 后端 R.fail(404, ...) 是 HTTP 200 + code=404（资源不存在），用业务码做 status，
    // 前端才能区分「不存在」空态与「网络/服务失败」，而不是一律拿到 200
    throw new ApiError(payload?.msg || '请求失败，请稍后重试', payload?.code ?? response.status)
  }
  return (payload.data === undefined ? payload : payload.data) as T
}

export const login = (username: string, password: string, remember: boolean) =>
  pcRequest<LoginResult>('/login', { method: 'POST', body: { username, password, remember } })

/** 到期前静默续期：令牌值不变、有效期重置，并取回最新账号。 */
export const refreshToken = (token: string, remember: boolean) =>
  pcRequest<LoginResult>('/refresh', { method: 'POST', body: { remember }, token })

/** 冷启动复核登录态：token 有效时取回最新账号，账号停用会被后端判为未登录。 */
export const fetchSession = (token: string) => pcRequest<PortalAccount>('/session', { token })

export const logout = (token: string) => pcRequest<unknown>('/logout', { method: 'POST', body: {}, token })
