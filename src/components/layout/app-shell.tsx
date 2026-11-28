import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import {
  Building2,
  Compass,
  Heart,
  LayoutDashboard,
  MessagesSquare,
  Radar,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CommandPalette } from '@/components/command-palette'
import { CompareDock } from '@/components/compare-dock'
import { PersonAvatar } from '@/components/person-avatar'
import { Button, IconButton } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Selector } from '@/components/ui/select'
import { WorkspaceFloatingActions } from '@/components/workspace-floating-actions'
import { EASE_OUT } from '@/lib/ease'
import { NAV, type NavKey } from '@/lib/navigation'
import { productOptionQuery } from '@/lib/requirement-api'
import { session } from '@/lib/session'
import { cn } from '@/lib/utils'
import { BRAND_NAME, BrandMark } from './brand-mark'
import { BreadcrumbContext, Breadcrumbs, useBreadcrumbParents, type Breadcrumb } from './breadcrumbs'

export type { NavKey } from '@/lib/navigation'

const topNavItems = NAV

const navIcons: Record<NavKey, ReactNode> = {
  '/overview': <LayoutDashboard size={17} />,
  '/content-services': <Sparkles size={17} />,
  '/peers': <Building2 size={17} />,
  '/creators': <Compass size={17} />,
  '/channels': <Radar size={17} />,
  '/sentiment': <MessagesSquare size={17} />,
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: state => state.location.pathname })
  const operations = pathname !== '/account' && pathname !== '/account/'
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--desk-canvas)">
        <a
          href="#desk-content"
          className="sr-only z-50 rounded-md bg-(--desk-surface) p-2 text-primary focus:not-sr-only focus:absolute"
        >
          跳到工作区
        </a>
        <TopBar />
        <main
          data-operations={operations || undefined}
          id="desk-content"
          tabIndex={-1}
          data-scroll-restoration-id="app-content"
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain scroll-pt-[calc(var(--app-bar)+3rem)] pb-[env(safe-area-inset-bottom,0px)]"
        >
          <div className="mx-auto flex h-full w-full min-w-0 max-w-[var(--app-max)] flex-col px-[var(--app-gutter)]">
            {children}
          </div>
        </main>
        <CommandPalette />
        <CompareDock />
        <WorkspaceFloatingActions />
      </div>
    </MotionConfig>
  )
}

export function PageContent({
  nav,
  title,
  parents,
  parentPage,
  productCode,
  breadcrumbSuffix,
  breadcrumbActions,
  children,
}: {
  nav?: NavKey
  title?: string
  parents?: Breadcrumb[]
  parentPage?: Breadcrumb
  productCode?: string
  breadcrumbSuffix?: ReactNode
  breadcrumbActions?: ReactNode
  children: ReactNode
}) {
  const location = useRouterState({ select: state => state.location })
  const currentNav = NAV.find(item => item.to === nav)
  const history = useBreadcrumbParents(parents)
  const historyPath = history.findIndex(
    item => item.href.split(/[?#]/)[0].replace(/\/$/, '') === location.pathname.replace(/\/$/, ''),
  )
  const base = historyPath < 0 ? history : history.slice(0, historyPath)
  const ancestors = title
    ? parentPage && !base.some(item => item.href.split(/[?#]/)[0] === parentPage.href)
      ? [...base, parentPage]
      : base
    : []
  const activeNav = ancestors[0]?.nav ?? nav
  const activeSection = NAV.find(item => item.to === activeNav) ?? currentNav
  const current = { label: title ?? activeSection?.label ?? '', href: location.href, nav: activeNav }
  const trail = current.label ? [...ancestors, current].slice(-8) : []

  return (
    <BreadcrumbContext.Provider value={trail}>
      {title && ancestors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
          {breadcrumbSuffix ? (
            <div className="flex flex-wrap items-center gap-2">
              <Breadcrumbs parents={ancestors} current={title} />
              {breadcrumbSuffix}
            </div>
          ) : (
            <Breadcrumbs parents={ancestors} current={title} />
          )}
          {breadcrumbActions}
          {productCode && <ProductPicker code={productCode} />}
        </div>
      )}
      {children}
    </BreadcrumbContext.Provider>
  )
}

function MobileNavItem({
  to,
  label,
  icon,
  selected,
  onSelect,
}: {
  to: NavKey | '/favorites' | '/account'
  label: string
  icon: ReactNode
  selected: boolean
  onSelect: () => void
}) {
  return (
    <Link
      to={to}
      preload="viewport"
      onClick={onSelect}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        selected
          ? 'bg-primary/10 font-semibold text-primary'
          : 'text-ink-secondary hover:bg-surface-hover hover:text-foreground',
      )}
    >
      <span className="shrink-0" aria-hidden>{icon}</span>
      <span className="truncate">{label}</span>
    </Link>
  )
}

function TopBar() {
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const mobileMenuId = useId()
  const pathname = useRouterState({ select: state => state.location.pathname })
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const activeNav = useRouterState({
    select: ({ location }) => {
      const { pathname, search, state } = location
      if (pathname.startsWith('/fund/')) {
        return (
          state.breadcrumbParents?.[0]?.nav ??
          '/peers'
        )
      }
      if (pathname === '/fund-compare' || pathname === '/company-compare') return '/peers'
      if (pathname === '/creator-compare') return '/creators'
      if (pathname.startsWith('/company/')) {
        return state.breadcrumbParents?.[0]?.nav ?? '/peers'
      }
      if (pathname.startsWith('/creators/')) {
        return state.breadcrumbParents?.[0]?.nav ?? (search.product ? '/peers' : '/creators')
      }
      if (pathname.startsWith('/content-services/')) return '/content-services'
      if (pathname === '/favorites') return '/peers'
      return NAV.find(item => pathname === item.to)?.to
    },
  })
  const customerName = account?.customerShortName || account?.customerName
  const activeLabel = NAV.find(item => item.to === activeNav)?.label ?? (pathname.startsWith('/account') ? '个人中心' : undefined)

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileNavOpen])

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-card print:hidden">
      <div className="mx-auto flex min-h-[var(--app-bar)] max-w-[var(--app-max)] items-center justify-between gap-4 px-[var(--app-gutter)]">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label={mobileNavOpen ? '收起导航菜单' : '打开导航菜单'}
              aria-expanded={mobileNavOpen}
              aria-controls={mobileMenuId}
              onClick={() => setMobileNavOpen(v => !v)}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-foreground/80 transition-colors hover:bg-muted sm:hidden focus-visible:outline-2 focus-visible:outline-ring"
            >
              {mobileNavOpen ? <X size={19} aria-hidden /> : <span className="flex flex-col gap-1" aria-hidden><i className="block h-0.5 w-4 rounded bg-current" /><i className="block h-0.5 w-4 rounded bg-current" /><i className="block h-0.5 w-3 rounded bg-current" /></span>}
            </button>
            <Link
              to="/overview"
              className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground shadow-2xs sm:size-9">
                <BrandMark className="size-5 invert sm:size-6 dark:invert-0" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground sm:text-[15px]">
                {BRAND_NAME}
              </span>
            </Link>
          </div>

          <nav aria-label="主导航" className="hidden items-center gap-1 xl:flex">
            {topNavItems.map(item => {
              const selected = activeNav === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  preload="viewport"
                  aria-current={selected ? 'page' : undefined}
                  className={cn(
                    'relative inline-flex h-[var(--app-bar)] items-center px-3 text-sm font-medium whitespace-nowrap transition-colors',
                    selected ? 'text-primary' : 'text-foreground/72 hover:text-foreground',
                  )}
                >
                  {item.label}
                  {selected && (
                    <motion.span
                      layoutId="topbar-active-line"
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      aria-hidden
                      className="absolute inset-x-2.5 bottom-0 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </Link>
              )
            })}
          </nav>

          <div className="hidden sm:flex xl:hidden">
            <Selector
              label="工作区导航"
              isLabelHidden
              size="sm"
              value={topNavItems.find(item => item.to === activeNav)?.to ?? ''}
              placeholder="工作区"
              options={topNavItems.map(item => ({ value: item.to, label: item.label }))}
              onChange={value => {
                const target = topNavItems.find(item => item.to === value)
                if (target) void navigate({ to: target.to })
              }}
            />
          </div>

          {activeLabel && (
            <span className="truncate rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground/80 sm:hidden">
              {activeLabel}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Button
            label="搜索基金、公司、达人"
            aria-label="全局搜索"
            variant="secondary"
            className="hidden min-h-9 justify-between gap-4 border border-border bg-muted/65 text-foreground/72 hover:bg-muted sm:inline-flex"
            icon={<Search aria-hidden size={15} />}
            endContent={<Kbd keys="mod+k" />}
            onClick={() => window.dispatchEvent(new Event('command-palette:open'))}
          />
          <IconButton
            label="全局搜索"
            icon={<Search size={18} />}
            variant="ghost"
            className="sm:hidden"
            onClick={() => window.dispatchEvent(new Event('command-palette:open'))}
          />
          <Link
            to="/account"
            aria-label="个人中心"
            title="个人中心"
            className="rounded-full focus-visible:outline-2 focus-visible:outline-ring"
          >
            <PersonAvatar name={account?.name || customerName || '我'} src={account?.avatar} />
          </Link>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {mobileNavOpen && (
          <motion.nav
            id={mobileMenuId}
            aria-label="移动端主导航"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="border-t border-border bg-card px-3 py-3 shadow-md sm:hidden"
          >
            <div className="max-h-[70dvh] space-y-3 overflow-y-auto">
              <div className="grid grid-cols-2 gap-1.5">
                {topNavItems.map(item => (
                  <MobileNavItem
                    key={item.to}
                    to={item.to}
                    label={item.label}
                    icon={navIcons[item.to]}
                    selected={activeNav === item.to}
                    onSelect={() => setMobileNavOpen(false)}
                  />
                ))}
                <MobileNavItem
                  to="/favorites"
                  label="我的收藏"
                  icon={<Heart size={17} />}
                  selected={pathname === '/favorites'}
                  onSelect={() => setMobileNavOpen(false)}
                />
                <MobileNavItem
                  to="/account"
                  label="个人中心与委托"
                  icon={<UserRound size={17} />}
                  selected={pathname === '/account' || pathname === '/account/'}
                  onSelect={() => setMobileNavOpen(false)}
                />
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

function useProductLines() {
  const actor = useSyncExternalStore(session.subscribe, session.get)?.account.id
  const query = useQuery(productOptionQuery(actor))
  return (query.data ?? []).map(row => ({ code: row.code, name: row.productName ?? row.code }))
}

function ProductPicker({ code }: { code: string }) {
  const navigate = useNavigate()
  const parents = useBreadcrumbParents()
  const lines = useProductLines()
  const current = lines.find(line => line.code === code)
  if (!current) return null
  return (
    <Selector
      label="切换产品"
      isLabelHidden
      size="sm"
      variant="ghost"
      width={240}
      hasSearch={lines.length > 8}
      searchPlaceholder="搜索产品"
      options={lines.map(line => ({ value: line.code, label: line.name, description: line.code }))}
      value={code}
      onChange={next => {
        if (!next || next === current.code) return
        void navigate({ to: '/fund/$code', params: { code: next }, state: { breadcrumbParents: parents } })
      }}
      renderValue={() => '切换产品'}
    />
  )
}
