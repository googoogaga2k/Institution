import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChartNoAxesCombined, ChevronRight, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { isAntPlatform, type FundTrendScope } from './fund-platform-trend'
import { HolderAvatars } from './fund-holders'
import type { FundHolder } from '@/lib/creator-api'
import { AddToCompare } from '@/components/compare-dock'
import { FavoriteButton } from '@/components/favorite-button'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { PlatformIcon } from '@/components/platform-icon'
import { channelQueries, listedFunds } from '@/lib/channel-api'
import { EMPTY, num, pct, rank, signed, tone } from '@/lib/format'
import { FundHolderBehaviorCard } from './fund-holder-behavior-card'
import type { PlazaFund } from '@/lib/peer-api'
import { productQueries } from '@/lib/product-api'
import type { FundDetailView } from './fund-plaza-detail'

function count(value: number | null | undefined, unit: string) {
  if (value == null) return EMPTY
  return value >= 10000 ? num(value / 10000) + ' 万' : num(value, 0) + ' ' + unit
}

function Metric({ label, value, title, onClick, valueColor = '' }: {
  label: string
  value: string
  title?: string
  onClick?: () => void
  valueColor?: string
}) {
  return <section className="min-w-0" title={title}>
    <dt className="mb-1 text-xs text-foreground/72">{label}</dt>
    <dd className={'figure text-lg font-bold tracking-tight ' + (value === EMPTY ? 'text-ink-tertiary font-medium' : valueColor || 'text-foreground')}>
      {onClick && value !== EMPTY
        ? <button type="button" className="inline-flex items-center gap-0.5 rounded-sm text-foreground transition-colors hover:text-primary hover:underline" aria-label={label + ' ' + value + '，查看明细'} onClick={onClick}>{value}<ChevronRight size={13} aria-hidden className="text-ink-tertiary"/></button>
        : value}
    </dd>
  </section>
}

function cash(value: number | null) {
  if (value == null) return EMPTY
  return Math.abs(value) >= 10000 ? signed(value / 10000) + ' 万' : signed(value, Number.isInteger(value) ? 0 : 2) + ' 元'
}

export function FundPlazaCards({ funds, holders, onOpen, trendScope }: {
  trendScope: FundTrendScope
  funds: PlazaFund[]
  holders?: Record<string, FundHolder[]>
  onOpen: (fund: PlazaFund, view: FundDetailView) => void
}) {
  const boards = useQuery(channelQueries.boards({ channel: 'ant_wealth' }))
  const hasOwnFunds = funds.some(fund => fund.isUs)
  const products = useQuery({ ...productQueries.products({ span: 30 }), enabled: hasOwnFunds, staleTime: 60_000 })
  const operations = useMemo(() => new Map(products.data?.rows.map(row => [row.code, row])), [products.data])
  const listed = useMemo(() => listedFunds(boards.data?.rows ?? []), [boards.data])
  return <>
    {hasOwnFunds && products.isError && <p role="status" className="mb-3 text-sm text-(--plaza-subtle)">达人指标加载失败
      <button type="button" className="ml-2 rounded-sm text-primary hover:underline" onClick={() => void products.refetch()}>重新加载</button>
    </p>}
    <ul aria-label="基金运营卡片" className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {funds.map(fund => {
      const name = fund.name || fund.code
      const board = listed.get(fund.code)
      const product = operations.get(fund.code)
      const net = product?.net == null ? null : Number(product.net)
      const observations = trendScope.query.data?.rows.filter(row => row.code === fund.code) ?? []
      const single = trendScope.platforms.length === 1 ? trendScope.platforms[0] : undefined
      const scoped = observations.filter(row => trendScope.platforms.some(platform => platform.id === row.platformId))
        .sort((a, b) => b.date.localeCompare(a.date))
      const antInScope = trendScope.platforms.some(isAntPlatform)
      const antObserved = fund.antHolders != null || fund.antPosts != null || fund.antReads != null || Boolean(board)
      const observedPlatforms = trendScope.platforms.filter(platform =>
        (isAntPlatform(platform) && antObserved) || observations.some(row => row.platformId === platform.id))
      const latestHolders = scoped.find(row => row.holders != null)
      const latestViews = scoped.find(row => row.pageViews != null)
      return <li key={fund.code} className="min-w-0">
        <article aria-label={name} className="group @container flex h-full min-w-0 flex-col gap-3.5 overflow-hidden rounded-lg border border-border bg-card p-4 transition-colors hover:border-foreground/20 focus-within:border-primary/40">
          <header className="flex min-w-0 items-center gap-1.5">
            {observedPlatforms.map(platform => <span key={platform.id} className="shrink-0" role="img" aria-label={platform.name + '有观测数据'} title={platform.name}><PlatformIcon name={platform.name}/></span>)}
            {fund.company && <DetailLink to="/company/$owner" params={{ owner: fund.company }} aria-label={fund.company + '公司档案'}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-medium text-foreground/80 hover:border-primary/40 hover:text-primary">
              <FundCompanyIdentity name={fund.company}/>
            </DetailLink>}
            <span className="ml-auto"><AddToCompare kind="fund" id={fund.code} name={name} sub={fund.code}/></span>
            <FavoriteButton kind="fund" id={fund.code} name={name} sub={fund.code} className="rounded-full! border-0! bg-transparent!"/>
          </header>
          <section className="flex min-w-0 items-center justify-between gap-3">
            <section className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground"><DetailLink to="/fund/$code" params={{ code: fund.code }} title={name}
                className="block truncate hover:text-primary hover:underline">{name}</DetailLink></h3>
              <p className="mt-1 flex min-h-5 items-center gap-2 text-xs text-ink-tertiary">
                <span className="figure shrink-0">{fund.code}</span>
                {fund.category && <span title={fund.category} className="truncate border-l border-border pl-2">{fund.category}</span>}
              </p>
            </section>
            <HolderAvatars rows={holders?.[fund.code] ?? []} fundName={name} code={fund.code}/>
          </section>
          <dl className="grid grid-cols-2 gap-x-2 gap-y-3 rounded-md border border-border bg-muted px-3.5 py-3">
            {antInScope ? <Metric label="蚂蚁持有人数" value={count(fund.antHolders, '人')} title={fund.holderDate ?? undefined}/>
              : single ? <Metric label={single.name + '持有人数'} value={count(latestHolders?.holders, '人')} title={latestHolders?.date}/>
              : <Metric label="披露经营数据的平台" value={count(trendScope.query.data ? observedPlatforms.length : null, '个')}/>}
            {fund.isUs ? <>
              <Metric label="持仓达人" value={count(holders ? (holders[fund.code]?.length ?? 0) : null, '位')} onClick={holders?.[fund.code]?.length ? () => onOpen(fund, 'creators') : undefined}/>
              <Metric label="30 日达人净买入" value={cash(net)} valueColor={net ? tone(net) : ''} title={products.data?.from && products.data.anchorDate ? products.data.from + ' 至 ' + products.data.anchorDate : undefined}/>
            </> : <>
              <Metric label="近一年收益率" value={fund.return1y == null ? EMPTY : pct(Number(fund.return1y))} valueColor={tone(fund.return1y == null ? null : Number(fund.return1y))} title={fund.returnDate ?? undefined}/>
              <Metric label="近一年同类排名" value={rank(fund.rankNo, fund.rankCount)} title={fund.returnDate ?? undefined}/>
            </>}
            {antInScope ? <Metric label="30 日蚂蚁帖子" value={count(fund.antPosts, '篇')} onClick={() => onOpen(fund, 'platform')}/>
              : single ? <Metric label="最近披露日浏览量" value={count(latestViews?.pageViews, '次')} title={latestViews?.date}/>
              : <Metric label="最近披露日" value={scoped[0]?.date ?? EMPTY}/>}
          </dl>
          <FundHolderBehaviorCard code={fund.code} antInScope={antInScope}/>
          <footer className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            {antInScope && board ? <Link to="/channels" search={{ channel: 'ant_wealth', fund: fund.code, board: board.bestBoard, date: boards.data?.statDate ?? undefined }}
              title={board.bestBoardName + ' · 第 ' + board.best + ' 名'} className="inline-flex min-w-0 items-center gap-1 text-foreground/72 hover:text-primary hover:underline">
              <Trophy size={13} aria-hidden className="shrink-0 text-pending-foreground"/><span className="truncate">{board.bestBoardName} · 第 {board.best} 名</span>
            </Link> : null}
            <button type="button" onClick={() => onOpen(fund, 'platform')}
              className="ml-auto inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary">
              <ChartNoAxesCombined size={13} aria-hidden/>平台数据<ChevronRight size={13} aria-hidden/>
            </button>
          </footer>
        </article>
      </li>
    })}
    </ul>
  </>
}
