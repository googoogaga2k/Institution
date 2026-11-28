/**
 * 机构端 PC · 元数据资源。
 *
 * RESTful：GET /portal/pc/meta、GET /portal/pc/meta/freshness。
 * 请求层复用 lib/api.ts 的 pcRequest（信封、超时、401 广播），不另写 fetch。
 * 未采集的日期一律 null，前端据此显示「未接入」而不是 0 或占位日期。
 */
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'

const BASE = '/portal/pc'

export type PortalMeta = {
  anchorDate: string | null
  houseCompany: string | null
  houseFunds: string[]
  customerId: string
}

export type FreshnessDimension = {
  key: string
  label: string
  latest: string | null
  note: string | null
  connected: boolean
}

export type PortalFreshness = {
  anchorDate: string | null
  dimensions: FreshnessDimension[]
}

export const metaApi = {
  meta: (signal?: AbortSignal) =>
    pcRequest<PortalMeta>('/meta', { base: BASE, token: session.get()?.token, signal }),

  freshness: (signal?: AbortSignal) =>
    pcRequest<PortalFreshness>('/meta/freshness', { base: BASE, token: session.get()?.token, signal }),
}
