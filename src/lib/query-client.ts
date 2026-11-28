import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'
import { session } from './session'

export const queryClient = new QueryClient({
  defaultOptions: {
    // 离线写入立即返回给用户，避免重连时自动补交审核或需求。
    mutations: { networkMode: 'always' },
    queries: {
      networkMode: 'offlineFirst',
      refetchOnMount: () => navigator.onLine,
      refetchOnReconnect: 'always',
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => count < 1 && error instanceof ApiError && [502, 503, 504].includes(error.status),
    },
  },
})

// 工作台、个人中心和基金详情共用委托列表。仅订阅中的前台页面需要跟进跨端变更。
const orderUpdates = { refetchInterval: 15_000, refetchOnWindowFocus: 'always' } as const
queryClient.setQueryDefaults(['requirements', 'workspace'], orderUpdates)
queryClient.setQueryDefaults(['requirements', 'detail'], orderUpdates)

function accountScope() {
  const account = session.get()?.account
  if (!account) return null
  return JSON.stringify([
    account.id, account.customerId, account.role, account.market, account.export,
    account.products.toSorted(), (account.productCodes ?? []).toSorted(),
  ])
}

let account = accountScope()
let sessionVersion = 0
let sessionAbort = new AbortController()

/** 续期复用缓存，账号或授权范围变化时清空旧数据。 */
export const getQuerySession = () => account === null ? null : sessionVersion
export const getQuerySessionSignal = () => sessionAbort.signal

session.subscribe(() => {
  const next = accountScope()
  if (next === account) return
  account = next
  sessionVersion += 1
  sessionAbort.abort()
  sessionAbort = new AbortController()
  queryClient.clear()
})
