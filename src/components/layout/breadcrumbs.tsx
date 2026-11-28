import { Link, useRouterState, type LinkComponentProps, type RegisteredRouter } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { createContext, Fragment, useContext } from 'react'
import { parseWorkspaceSearch, type NavKey } from '@/lib/navigation'

export type Breadcrumb = { label: string; href: string; nav?: NavKey }

declare module '@tanstack/react-router' {
  interface HistoryState {
    breadcrumbParents?: Breadcrumb[]
  }
}

export const BreadcrumbContext = createContext<Breadcrumb[]>([])

export function useBreadcrumbParents(fallback: Breadcrumb[] = []) {
  return useRouterState({ select: state => state.location.state.breadcrumbParents }) ?? fallback
}

/** 详情链接记住上一页的 URL，包含日期、份额和列表筛选。 */
type RouteLink<T extends string> = LinkComponentProps<'a', RegisteredRouter, string, T> & { to: T }

type DetailLinkProps =
  | RouteLink<'/account'>
  | RouteLink<'/company/$owner'>
  | RouteLink<'/fund/$code'>
  | RouteLink<'/fund/$code/creators/$group'>
  | RouteLink<'/fund/$code/ops'>
  | RouteLink<'/creators/$creatorId'>

export function DetailLink(props: DetailLinkProps) {
  const parents = useContext(BreadcrumbContext)
  const state = parents.length ? { breadcrumbParents: parents } : undefined
  switch (props.to) {
    case '/account': return <Link {...props} to="/account" state={state} />
    case '/company/$owner': return <Link {...props} to="/company/$owner" state={state} />
    case '/fund/$code': return <Link {...props} to="/fund/$code" state={state} />
    case '/fund/$code/creators/$group': return <Link {...props} to="/fund/$code/creators/$group" state={state} />
    case '/fund/$code/ops': return <Link {...props} to="/fund/$code/ops" state={state} />
    case '/creators/$creatorId': return <Link {...props} to="/creators/$creatorId" state={state} />
  }
}

export function Breadcrumbs({ parents, current }: { parents: Breadcrumb[]; current: string }) {
  return (
    <nav aria-label="面包屑" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
        {parents.map((item, index) => {
          const url = new URL(item.href, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
          const search = parseWorkspaceSearch(url.search)
          const state = { breadcrumbParents: parents.slice(0, index) }
          return (
            <Fragment key={item.href + index}>
              <li className="min-w-0 max-w-60 truncate">
                <Link
                  to={url.pathname}
                  search={search}
                  hash={url.hash.slice(1)}
                  state={state}
                  className="transition-colors hover:text-primary hover:underline underline-offset-4"
                >
                  {item.label}
                </Link>
              </li>
              <li aria-hidden="true" className="text-ink-tertiary">
                <ChevronRight className="size-3 shrink-0 opacity-70" />
              </li>
            </Fragment>
          )
        })}
        <li aria-current="page" className="min-w-0 max-w-60 truncate font-medium text-foreground">
          {current}
        </li>
      </ol>
    </nav>
  )
}

/** 基金与公司的列表归属：两个排行都在「广场」下，各自一个 tab */
export const marketFundList: Breadcrumb[] = [
  { label: '广场', href: '/peers', nav: '/peers' },
  { label: '基金排行', href: '/peers' },
]
export const marketCompanyList: Breadcrumb[] = [
  marketFundList[0],
  { label: '基金公司排行', href: '/peers?view=companies' },
]
