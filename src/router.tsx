import { EVALUATION_FILTERS, type EvaluationFilters } from '@/lib/creator-evaluation'
import { Outlet, createRootRoute, createRoute, lazyRouteComponent, redirect, useRouterState } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import { DetailSkeleton, OverviewSkeleton, PlazaSkeleton, TableSkeleton } from '@/components/page-skeleton'
import { AppShell } from '@/components/layout/app-shell'
import { EASE_OUT } from '@/lib/ease'
import { rememberRedirect, session } from '@/lib/session'
import { productQueries } from '@/lib/product-api'
import { queryClient } from '@/lib/query-client'
import { CREATOR_FAN_BANDS, CREATOR_RATING_FILTERS, CREATOR_RISK_FILTERS } from '@/lib/creator-labels'
import { CREATOR_CONTENT_SIGNALS, type CreatorContentSignal } from '@/routes/creator-discovery-data'
import { FUND_PERIODS } from '@/lib/fund-performance'
import { compareFundCodes, type CompareChart, type ComparePeriod } from '@/lib/fund-compare'
import { isProductEvidenceRef, productPlatforms, sentimentTopics, sentimentViews, type ProductSource, type ProductTone, type SentimentTopic, type SentimentView } from '@/lib/sentiment-api'

/**
 * 页面按路由分包。顶部导航的可见入口会预加载页面代码，其他页面按导航意图加载；
 * 等待期间由各路由的 pendingComponent 展示骨架。
 */
const SignIn = lazyRouteComponent(() => import('@/routes/sign-in'), 'SignIn')
const Overview = lazyRouteComponent(() => import('@/routes/overview'), 'Overview')
const MarketOverview = lazyRouteComponent(() => import('@/routes/market-overview'), 'MarketOverview')
const ContentServices = lazyRouteComponent(() => import('@/routes/content-services'), 'ContentServices')
const ServiceDetail = lazyRouteComponent(() => import('@/routes/content-services'), 'ServiceDetail')
const ServiceCheckout = lazyRouteComponent(() => import('@/routes/service-checkout'), 'ServiceCheckout')
const Favorites = lazyRouteComponent(() => import('@/routes/favorites'), 'Favorites')
const ChannelsPage = lazyRouteComponent(() => import('@/routes/channels'), 'ChannelsPage')
const Sentiment = lazyRouteComponent(() => import('@/routes/sentiment'), 'Sentiment')
const Peers = lazyRouteComponent(() => import('@/routes/peers'), 'Peers')
const CompanyCompare = lazyRouteComponent(() => import('@/routes/company-compare'), 'CompanyCompare')
const CreatorCompare = lazyRouteComponent(() => import('@/routes/creator-compare'), 'CreatorCompare')
const FundCompare = lazyRouteComponent(() => import('@/routes/fund-compare'), 'FundCompare')
const FundPage = lazyRouteComponent(() => import('@/routes/fund-dossier'), 'FundPage')
const FundCreators = lazyRouteComponent(() => import('@/routes/fund-creators'), 'FundCreators')
const FundOps = lazyRouteComponent(() => import('@/routes/fund-ops'), 'FundOps')
const Company = lazyRouteComponent(() => import('@/routes/company'), 'Company')
const Creators = lazyRouteComponent(() => import('@/routes/creators'), 'Creators')
const CreatorDetail = lazyRouteComponent(() => import('@/routes/creator-detail'), 'CreatorDetail')
const Requirements = lazyRouteComponent(() => import('@/routes/requirements'), 'Requirements')

/**
 * 路由切换过渡：只做一次 160ms 的淡入，不带位移、不带缩放入场。
 * 位移会让短页面闪出滚动条，缩放会糊字；而这一层的目的只是「换页感」，
 * 真正的丝滑交给页面内部的 NumberTicker / Popover / hover 过渡。
 * prefers-reduced-motion 下直接跳过。
 */
function RouteContents() {
  // 地址先于路由匹配更新。等新页面实际接管 Outlet 后再启动过渡。
  const pathname = useRouterState({ select: state => state.matches.at(-1)?.pathname })
  const reduced = useReducedMotion()
  return (
    <motion.div
      key={pathname}
      className="flex h-full min-h-0 flex-col"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: EASE_OUT }}
    >
      <Outlet />
    </motion.div>
  )
}

const rootRoute = createRootRoute()
const creatorTasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/creator-tasks',
  component: lazyRouteComponent(() => import('./routes/creator-tasks'), 'CreatorTasks'),
})

const requireSession = () => {
  if (!session.get()) {
    rememberRedirect(window.location.pathname + window.location.search)
    throw redirect({ to: '/sign-in' })
  }
}

const authenticatedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authenticated',
  beforeLoad: requireSession,
  component: () => <AppShell><RouteContents /></AppShell>,
})

const flag = (value: unknown) => value === true || value === '1' || value === 'true'

const platformIds = (value: unknown) => /^[0-9]{1,20}(,[0-9]{1,20})*$/.test(String(value)) ? String(value) : undefined
const str = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const choice = (value: unknown, options: Record<string, string>) =>
  typeof value === 'string' ? [...new Set(value.split(',').filter(v => Object.hasOwn(options, v)))].join(',') || undefined : undefined
const dateSearch = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString().slice(0, 10) === value ? value : undefined

// 一级页面代码就绪后立即挂载，使页内查询可以马上启动。
const topNavPending = { pendingMinMs: 0 }

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  beforeLoad: () => {
    if (session.get()) throw redirect({ to: '/overview' })
  },
  component: SignIn,
})

const servicesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/content-services',
  component: ContentServices,
})
const serviceDetailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/content-services/$serviceId',
  component: ServiceDetail,
  pendingComponent: DetailSkeleton,
})
const serviceCheckoutRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/content-services/$serviceId/checkout',
  validateSearch: (search: Record<string, unknown>): import('@/lib/requirement-api').ServiceContext => ({
    fund: /^[0-9]{6}$/.test(String(search.fund)) ? String(search.fund) : undefined,
    news: typeof search.news === 'string' && /^[1-9][0-9]{0,18}$/.test(search.news) ? search.news : undefined,
    evidence: isProductEvidenceRef(search.evidence) ? search.evidence : undefined,
    subject: str(search.subject)?.slice(0, 500),
    marketCitation: str(search.marketCitation)?.slice(0, 500),
  }),
  component: ServiceCheckout,
  pendingComponent: DetailSkeleton,
})

const overviewRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/overview',
  validateSearch: (search: Record<string, unknown>): { span?: number } => ({
    span: [7, 30, 90].includes(Number(search.span)) ? Number(search.span) : undefined,
  }),
  component: Overview,
  pendingComponent: OverviewSkeleton,
})

const plazaSearch = (search: Record<string, unknown>): {
  view?: 'companies' | 'rankings'; q?: string; category?: string; self?: boolean
  platform?: string; holderBand?: string; readBand?: string
  basis?: string; company?: string; sort?: string; vs?: string
  page?: number
} => ({
  view: search.view === 'companies' || search.view === 'rankings' ? search.view : undefined,
  q: str(search.q),
  category: str(search.category),
  self: search.self === false || search.self === 'false' || search.self === '0' || search.self === 0 ? false : flag(search.self) || undefined,
  platform: platformIds(search.platform),
  holderBand: str(search.holderBand),
  readBand: str(search.readBand),
  basis: str(search.basis),
  company: str(search.company),
  sort: str(search.sort),
  vs: str(search.vs),
  page: Number.isSafeInteger(Number(search.page)) && Number(search.page) > 0 ? Number(search.page) : undefined,
})

const productsRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/account/products',
  beforeLoad: () => {
    throw redirect({ to: '/peers' })
  },
})

/** 市场行情暂时下线，访问旧路径时直接重定向至基金与同业。 */
const marketRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/market',
  beforeLoad: () => {
    throw redirect({ to: '/peers' })
  },
  validateSearch: (search: Record<string, unknown>): {
    scope?: 'all' | 'our' | 'empty'; sort?: string
    view?: 'sector' | 'theme' | 'news' | 'fund' | 'fundRank'
    index?: string; rankDate?: string; rankDirection?: 'up' | 'down'; rankCategory?: string; rankOwn?: boolean; rankPage?: number; rankSort?: string
    newsTag?: string; q?: string; newsSpan?: number; newsChannel?: 'announce'
    sectorType?: 'concept'; sectorSort?: 'pct' | 'mainInflow' | 'amount'; sectorDir?: 'asc'
  } => ({
    scope: search.scope === 'all' || search.scope === 'our' || search.scope === 'empty' ? search.scope : undefined,
    sort: str(search.sort),
    view: search.view === 'sector' || search.view === 'theme' || search.view === 'news' || search.view === 'fund' || search.view === 'fundRank' ? search.view : undefined,
    index: str(search.index),
    rankDate: dateSearch(search.rankDate),
    rankDirection: search.rankDirection === 'up' || search.rankDirection === 'down' ? search.rankDirection : undefined,
    rankCategory: str(search.rankCategory),
    rankOwn: flag(search.rankOwn) || undefined,
    rankSort: typeof search.rankSort === 'string' && /^(unitNav|changePct):(asc|desc)$/.test(search.rankSort) ? search.rankSort : undefined,
    rankPage: Number.isSafeInteger(Number(search.rankPage)) && Number(search.rankPage) > 1 ? Number(search.rankPage) : undefined,
    newsTag: str(search.newsTag),
    q: str(search.q),
    newsSpan: [7, 30].includes(Number(search.newsSpan)) ? Number(search.newsSpan) : undefined,
    newsChannel: search.newsChannel === 'announce' ? 'announce' : undefined,
    sectorType: search.sectorType === 'concept' ? 'concept' : undefined,
    sectorSort: search.sectorSort === 'pct' || search.sectorSort === 'amount' ? search.sectorSort : undefined,
    sectorDir: search.sectorDir === 'asc' ? 'asc' : undefined,
  }),
  component: MarketOverview,
  pendingComponent: () => <TableSkeleton rows={9} columns={6} />,
})

/** 我的收藏：基金 / 达人 / 基金公司三组 tab，取代旧「自选观察」单表 */
const favoritesRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/favorites',
  validateSearch: (search: Record<string, unknown>): { tab?: 'creator' | 'company' } => ({
    tab: search.tab === 'creator' || search.tab === 'company' ? search.tab : undefined,
  }),
  component: Favorites,
  pendingComponent: () => <TableSkeleton rows={6} columns={7} cards={0} />,
})

/** 监控：榜单、展位、上榜掉榜，独立成一级 */
const channelsRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/channels',
  validateSearch: (search: Record<string, unknown>): {
    channel?: string; board?: string; date?: string; slot?: string; event?: string; trend?: number; view?: 'sector' | 'analysis' | 'dynamics'; fund?: string
  } => ({
    channel: str(search.channel),
    board: str(search.board),
    date: str(search.date),
    slot: str(search.slot),
    event: str(search.event),
    trend: [7, 14, 30].includes(Number(search.trend)) ? Number(search.trend) : undefined,
    view: search.view === 'sector' || search.view === 'analysis' || search.view === 'dynamics' ? search.view : undefined,
    fund: str(search.fund),
  }),
  component: ChannelsPage,
  pendingComponent: () => <TableSkeleton rows={9} columns={7} />,
})

/** 机构端平台舆情 */
const sentimentRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/sentiment',
  validateSearch: (search: Record<string, unknown>): {
    view?: SentimentView; topic?: SentimentTopic; creatorId?: string; sample?: boolean
    fundCode?: string
    span?: number; tone?: ProductTone; source?: ProductSource; q?: string; platform?: string; page?: number
  } => ({
    view: sentimentViews.find(item => item.value === search.view)?.value,
    sample: flag(search.sample) || undefined,
    topic: sentimentTopics.find(item => item.value === search.topic)?.value,
    creatorId: /^[1-9][0-9]{0,18}$/.test(String(search.creatorId)) ? String(search.creatorId) : undefined,
    fundCode: /^[0-9]{6}$/.test(String(search.fundCode)) ? String(search.fundCode) : undefined,
    span: [1, 7, 30].includes(Number(search.span)) ? Number(search.span) : undefined,
    tone: search.tone === 'positive' || search.tone === 'neutral' || search.tone === 'negative' || search.tone === 'unrated'
      ? search.tone : undefined,
    source: search.source === 'community' || search.source === 'creator' ? search.source : undefined,
    q: str(search.q)?.trim().slice(0, 80) || undefined,
    platform: productPlatforms.find(item => item.value === search.platform)?.value,
    page: Number.isSafeInteger(Number(search.page)) && Number(search.page) > 1 ? Number(search.page) : undefined,
  }),
  component: Sentiment,
})

const peersRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/peers',
  validateSearch: plazaSearch,
  component: Peers,
  pendingComponent: PlazaSkeleton,
})

const fundCompareRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/fund-compare',
  validateSearch: (search: Record<string, unknown>): { codes?: string; platform?: string; view?: 'operations' | 'content' | 'performance' | 'profile'; period?: ComparePeriod; chart?: CompareChart } => ({
    codes: compareFundCodes(search.codes).join(',') || undefined,
    view: search.view === 'operations' || search.view === 'content' || search.view === 'performance' || search.view === 'profile' ? search.view : undefined,
    platform: search.platform === 'all' ? 'all' : platformIds(search.platform),
    period: search.period === 'common' || search.period === 'yearToDate' ? search.period : FUND_PERIODS.find(item => item.value === search.period)?.value,
    chart: search.chart === 'drawdown' || search.chart === 'sharpe' ? search.chart : undefined,
  }),
  component: FundCompare,
  pendingComponent: DetailSkeleton,
})

const companyCompareRoute = createRoute({
  ...topNavPending, getParentRoute: () => authenticatedRoute, path: '/company-compare',
  validateSearch: (s: Record<string, unknown>): {ids?: string; platform?: string} => ({ ids: str(s.ids), platform: platformIds(s.platform) }),
  component: CompanyCompare, pendingComponent: DetailSkeleton,
})
const creatorCompareRoute = createRoute({
  ...topNavPending, getParentRoute: () => authenticatedRoute, path: '/creator-compare',
  validateSearch: (s: Record<string, unknown>): {ids?: string; fund?: string; platform?: string} => ({ ids: str(s.ids), fund: compareFundCodes(s.fund)[0] as string | undefined, platform: str(s.platform) }),
  component: CreatorCompare, pendingComponent: DetailSkeleton,
})

/** /fund/$code 下的档案、逐笔和达人名单共享基金定位。 */
const fundLayoutRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/fund/$code',
  component: () => <Outlet />,
})

const fundChannelRoute = createRoute({
  pendingMinMs: 0,
  getParentRoute: () => fundLayoutRoute,
  path: '/',
  preloadStaleTime: 0,
  validateSearch: (search: Record<string, unknown>): { view?: 'ops' } => ({
    view: search.view === 'ops' ? 'ops' : undefined,
  }),
  component: FundPage,
  loader: ({ params, preload }) => {
    if (!preload) void queryClient.prefetchQuery(productQueries.detail(params.code))
  },
  pendingComponent: DetailSkeleton,
})

/** 名单页：人数点开就是这里，日期、份额随 query 一起带进来 */
const fundCreatorsRoute = createRoute({
  getParentRoute: () => fundLayoutRoute,
  path: '/creators/$group',
  validateSearch: (search: Record<string, unknown>): { from?: string; through?: string; share?: string; sort?: string } => ({
    from: str(search.from),
    through: str(search.through),
    share: str(search.share),
    sort: str(search.sort),
  }),
  component: FundCreators,
  pendingComponent: () => <TableSkeleton rows={9} columns={6} cards={2} />,
})

/** 逐笔流水：金额点得开的唯一落点 */
const fundOpsRoute = createRoute({
  getParentRoute: () => fundLayoutRoute,
  path: '/ops',
  validateSearch: (search: Record<string, unknown>): {
    from?: string; through?: string; share?: string; direction?: 'buy' | 'sell'; confirmed?: boolean; page?: number; sort?: string
  } => ({
    from: str(search.from),
    through: str(search.through),
    share: str(search.share),
    sort: str(search.sort),
    direction: search.direction === 'buy' || search.direction === 'sell' ? search.direction : undefined,
    confirmed: flag(search.confirmed) || undefined,
    page: Number.isSafeInteger(Number(search.page)) && Number(search.page) > 0 ? Number(search.page) : undefined,
  }),
  component: FundOps,
  pendingComponent: () => <TableSkeleton rows={10} columns={7} cards={2} />,
})

/** 公司页：本司与同业共用一套版面，同业只给公开可观察数据 */
const companyRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/company/$owner',
  validateSearch: (search: Record<string, unknown>): {
    sort?: string; view?: 'boards' | 'content'; boardDate?: string; channel?: string; boardChange?: 'new'
  } => ({
    sort: str(search.sort),
    view: search.view === 'boards' || search.view === 'content' ? search.view : undefined,
    boardDate: dateSearch(search.boardDate),
    channel: str(search.channel),
    boardChange: search.boardChange === 'new' ? 'new' : undefined,
  }),
  component: Company,
  pendingComponent: DetailSkeleton,
})

/** 达人库：横着看「谁在持续给我加仓」 */
const creatorsRoute = createRoute({
  ...topNavPending,
  getParentRoute: () => authenticatedRoute,
  path: '/creators',
  validateSearch: (search: Record<string, unknown>): {
    platform?: string; q?: string; sort?: string
    holdingFund?: string; holdingOnly?: true
    style?: string; fansBand?: string; rating?: string; risk?: string
    candidateFund?: string; candidateAttr?: string; candidateSignal?: string
    ownPositions?: true; ownBuys?: true; contentDays?: 7 | 30 | 90; contentSignal?: CreatorContentSignal
  } & EvaluationFilters => ({
    ...Object.fromEntries(EVALUATION_FILTERS.filter(key => key !== 'excludeHighRisk')
      .map(key => [key, str(search[key])?.trim().slice(0, 64) || undefined])),
    minCooperation: ['3', '4', '4.5', '5'].includes(String(search.minCooperation)) ? String(search.minCooperation) : undefined,
    excludeHighRisk: flag(search.excludeHighRisk) || undefined,
    platform: platformIds(search.platform),
    q: str(search.q),
    sort: str(search.sort),
    holdingFund: typeof search.holdingFund === 'string' || typeof search.holdingFund === 'number'
      ? String(search.holdingFund).trim().slice(0, 120) || undefined : undefined,
    holdingOnly: search.holdingOnly === true || search.holdingOnly === 'true' ? true : undefined,
    style: str(search.style)?.slice(0, 1000),
    fansBand: choice(search.fansBand, CREATOR_FAN_BANDS),
    rating: choice(search.rating, CREATOR_RATING_FILTERS),
    risk: choice(search.risk, CREATOR_RISK_FILTERS),
    candidateFund: /^\d{6}$/.test(String(search.candidateFund)) ? String(search.candidateFund) : undefined,
    ownPositions: flag(search.ownPositions) || undefined,
    ownBuys: flag(search.ownBuys) || undefined,
    contentDays: ([7, 30, 90] as const).find(days => days === Number(search.contentDays)),
    contentSignal: CREATOR_CONTENT_SIGNALS.find(signal => signal === search.contentSignal),
    candidateAttr: choice(search.candidateAttr, {equity:'股基',bond:'债基'}),
    candidateSignal: choice(search.candidateSignal, {buy:'有买入',hold:'有持仓'}),
  }),
  component: Creators,
  pendingComponent: PlazaSkeleton,
})

const creatorRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/creators/$creatorId',
  validateSearch: (
    search: Record<string, unknown>,
  ): { product?: string; span?: number; from?: string; through?: string; share?: string; kind?: 'ops' | 'posts' | 'hold' | 'sentiment'; origin?: 'products' | 'peers'; group?: 'buy' | 'sell' | 'hold'; tab?: 'activity' } => {
    const span = Number(search.span)
    const kind = str(search.kind)
    const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : undefined
    return {
      product: str(search.product),
      span: Number.isFinite(span) && span > 0 ? span : undefined,
      from: date(search.from),
      through: date(search.through),
      share: str(search.share),
      kind: kind === 'ops' || kind === 'posts' || kind === 'hold' || kind === 'sentiment' ? kind : undefined,
      origin: search.origin === 'products' || search.origin === 'peers' ? search.origin : undefined,
      group: search.group === 'buy' || search.group === 'sell' || search.group === 'hold' ? search.group : undefined,
      tab: ['activity', 'creator-activity', 'operations', 'ops'].includes(String(search.tab)) ? 'activity' : undefined,
    }
  },
  component: CreatorDetail,
  pendingComponent: DetailSkeleton,
})

const requirementsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/account',
  validateSearch: (search: Record<string, unknown>) => {
    const id = (value: unknown) => typeof value === 'string' && /^[1-9][0-9]{0,18}$/.test(value) ? value : undefined
    return {
      id: id(search.id),
      version: id(search.version),
      reportMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(search.reportMonth)) ? String(search.reportMonth) : undefined,
      attention: ['confirm','released','due','month-pending','month-working','month-delivered'].includes(String(search.attention)) ? String(search.attention) : undefined,
      view: ['orders','suppliers','profile'].includes(String(search.view)) ? String(search.view) : undefined,
      news: id(search.news),
      evidence: isProductEvidenceRef(search.evidence) ? search.evidence : undefined,
      fund: /^[0-9]{6}$/.test(String(search.fund)) ? String(search.fund) : undefined,
      subject: str(search.subject)?.slice(0, 500),
      marketCitation: str(search.marketCitation)?.slice(0, 500),
      create: flag(search.create) || undefined,
      page: Number.isSafeInteger(Number(search.page)) && Number(search.page) > 1 ? Number(search.page) : undefined,
    } as { view?: string; id?: string; version?: string; reportMonth?: string; attention?: string; news?: string; evidence?: string; fund?: string; subject?: string; marketCitation?: string; create?: boolean; page?: number }
  },
  component: Requirements,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/overview' })
  },
})

export const routeTree = rootRoute.addChildren([
  indexRoute,
  signInRoute,
  creatorTasksRoute,
  authenticatedRoute.addChildren([
    overviewRoute,
    servicesRoute,
    serviceDetailRoute,
    serviceCheckoutRoute,
    productsRoute,
    favoritesRoute,
    marketRoute,
    channelsRoute,
    sentimentRoute,
    requirementsRoute,
    peersRoute,
    creatorsRoute,
    companyRoute,
    fundCompareRoute,
    companyCompareRoute,
    creatorCompareRoute,
    fundLayoutRoute.addChildren([fundChannelRoute, fundCreatorsRoute, fundOpsRoute]),
    creatorRoute,
  ]),
])
