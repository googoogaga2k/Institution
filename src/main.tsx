import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { RouteError, RouteNotFound } from '@/components/error-state'
import { TableSkeleton } from '@/components/page-skeleton'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { NetworkStatus } from '@/components/workspace-preferences'
import { useColorMode } from './lib/appearance'
import { parseWorkspaceSearch } from './lib/navigation'
import { queryClient } from './lib/query-client'
import { SESSION_EXPIRED_EVENT, rememberRedirect, restore } from './lib/session'
import { routeTree } from './router'
import './index.css'

const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  parseSearch: parseWorkspaceSearch,
  getScrollRestorationKey: location => location.href,
  defaultPreload: 'intent',
  scrollRestoration: true,
  scrollToTopSelectors: ['[data-scroll-restoration-id="app-content"]'],
  // 三种版式的骨架由各路由自己指定，这里只做兜底
  defaultPendingComponent: TableSkeleton,
  defaultErrorComponent: RouteError,
  defaultNotFoundComponent: RouteNotFound,
  // 骨架屏由框架唤起：进入路由先等 140ms，避免快路径下闪一下；一旦出现至少留 280ms
  defaultPendingMs: 140,
  defaultPendingMinMs: 280,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

/**
 * 刻意不用 <StrictMode>：它会在 dev 下把整棵树挂载两次，第一次挂载产生的
 * react-query 查询在卸载时被 cancel（全部 queryFn 都接收 signal 并在 abort 时中断），
 * 第二次挂载再发一遍 —— 每个页面级接口因此打两次后端。生产构建不双挂载，
 * 但本地联调时这会把后端压力翻倍，权衡后关闭。
 */
function Application() {
  useColorMode()
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <QueryClientProvider client={queryClient}>
          <section className="flex h-dvh min-w-0 flex-col overflow-y-auto">
            <NetworkStatus />
            <RouterProvider router={router} />
          </section>
          <Toaster />
        </QueryClientProvider>
      </TooltipProvider>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(<Application />)

// 会话失效 / 冷启动复核失败时退回登录页，并记下原地址供登录后原路返回
function backToSignIn() {
  if (['sign-in', 'creator-tasks'].some(path => window.location.pathname === `${import.meta.env.BASE_URL}${path}`)) return
  rememberRedirect(window.location.pathname + window.location.search)
  void router.navigate({ to: '/sign-in' })
}

void restore().then(valid => {
  if (!valid) backToSignIn()
})

window.addEventListener(SESSION_EXPIRED_EVENT, backToSignIn)

// 开发模式下把 mock 生成器挂到 window，供 scripts/dump-mocks.mjs 导出 JSON。
// 生产构建里 import.meta.env.DEV 为 false，整个分支被摇掉，不会进包。
if (import.meta.env.DEV) {
  void import('@/mocks/dump').then(module => {
    ;(window as unknown as { __buildMocks?: () => Record<string, unknown> }).__buildMocks = module.buildMocks
  })
}
