/**
 * 机构端 PC · 产品与基金资源（RESTful）。
 *
 * 列表、详情和下钻各有一个资源，筛选由 lib/query-params.ts 统一映射。
 */
import { queryOptions } from '@tanstack/react-query'
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import { DEFAULT_SPAN, Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

/** 金额单位元；后端 BigDecimal 下发字符串，页面接入时统一归一化为数字 */
export type Amount = string | number

export type DayStats = {
  buyPeople: number
  buyAmount: Amount
  sellPeople: number
  sellAmount: Amount
}

export type FlowPoint = { date: string; net: Amount | null }

export type Products = {
  anchorDate: string | null
  from: string | null
  span: number
  net: Amount | null
  dailyFlow: (FlowPoint & { buy: Amount | null; sell: Amount | null; trades: number })[]
  rows: Array<{
    code: string
    name: string | null
    productId: string | null
    shareName: string | null
    channelHolders: number | null
    holderDate: string | null
    today: DayStats
    net: Amount | null
    tradeCount: number
    holders: number | null
  }>
}

export type Dossier = {
  code: string
  name: string | null
  company: string | null
  fundType: string | null
  sizeYuan: Amount | null
}

export type BenchmarkLine = {
  key: string
  name: string
  points: Array<{ d: string; v: Amount }>
}

export type DossierCharts = {
  captureDate: string | null
  profile: {
    fullName: string | null; managers: string | null; established: string | null; riskLevel: string | null
    benchmark: string | null; managementFeePct: Amount | null; custodyFeePct: Amount | null
    salesServiceFeePct: Amount | null; feeDescription: string | null; sizeDate: string | null
  } | null
  behavior: Array<{ index:number; label:string; negative:boolean; count:number|null; holdDays:Amount|null; tradeFreq:Amount|null; buyPoints:string[] }>
  holderNav: Array<{ d:string; v:Amount }>
  holderYield: Array<{ d:string; v:Amount }>
  holderHistory: Array<{ date:string; count:number }>
  operatingMeta: {
    attention?: {
      capturedAt: string
      holdingUserCnt: number | null
      subscriptionUserCnt: number | null
      tradeUserCnt: number | null
      visitWeekUserCnt: number | null
      visitMonthUserCnt: number | null
      searchMonthUserCnt: number | null
    }
    fourQuarterText?: string; labels?: string[]; topics?: string[]; managerNotes?: string[]
    tracking?: { value: Amount; period: string; sameIndexRankCnt: number; sameIndexRankNum: number }
  } | null
  industries?: {reportDate:string|null;rankNo:number;name:string;ratio:Amount;trend:string|null}[]
  holderBuckets: { date: string | null; label: string; count: number | null; share: Amount }[]
  notices: { title: string; date: string | null; category: string | null; url: string | null; fallbackUrl?: string | null }[]
  dividends: { date: string | null; exDate: string | null; perTen: Amount }[]
  indicatorRanks: { title: string; period: string; date: string | null; rankNo: number; rankCount: number }[]
  benchmarks: Record<string, BenchmarkLine[]>
  returns: Array<{
    periodKey: string
    label: string | null
    /** 区间收益以百分点表示，例如 -0.84 表示 -0.84%。 */
    pct: Amount | null
    peerAvgPct: Amount | null
    rankNo: number | null
    rankCount: number | null
    level: string | null
    levelDesc?: string | null
  }>
  scaleQuarters: Array<{ date: string; amountYuan: Amount | null; changeText: string | null }>
  investor: {
    holderDate: string | null
    personalPct: Amount | null
    institutionPct: Amount | null
    sharesSummary?:string|null
    personalShares?:Amount|null; institutionShares?:Amount|null
    totalShares: Amount | null
  } | null
  stockHoldings: Array<{
    reportDate: string | null
    rankNo: number
    quoteChangePct:Amount|null; quarterChangePct:Amount|null; quarterChangeText:string|null; quoteObserved:string|null; tags:string[]
    stockName: string
    stockCode: string | null
    weightPct: Amount | null
    marketCode: string | null
    industry: string | null
  }>
}

export type Operations = {
  code: string
  span: number
  totals: DayStats
  tradeCount: number
  holderCount: number
  series: FlowPoint[]
  recent: Array<{ platform: string | null; date: string | null; kolId: string | null; kolName: string | null; type: string | null; amount: Amount }>
  holdings: Array<{ platforms: string[]; kolId: string | null; kolName: string | null; amount: Amount; date: string | null }>
}

export type ProductDetail = { dossier: Dossier; isUs: boolean; operations: Operations;
  creatorActivity: { from: string; through: string; rows: CreatorOperation[] } | null
}
export type Activity = {
  dossier: Dossier
  from: string | null
  through: string | null
  series: FlowPoint[]
  rows: Operations['recent']
  holdings: Operations['holdings']
}

export type NavSeries = {
  name: string | null
  asOf: string | null
  refreshing: boolean
  points: Array<{ date: string; value: Amount | null; unitNav: Amount | null; dailyPct: Amount | null }>
}

export type EtfClose = { code: string; date: string | null; close: Amount | null }

export type HoldingAmount = { id: string; name: string | null; amount: Amount }
export type HoldingSummary = {
  date: string | null
  amount: Amount | null
  holderCount: number
  funds: HoldingAmount[]
  holders: Array<HoldingAmount & { fans: string | null; funds: HoldingAmount[]; platforms: string[] }>
  topHolders: HoldingAmount[]
  platforms: { name: string; creators: number; holdings: number }[]
}

export type CreatorOperation = {
  id: string; date: string; creatorId: string; creatorName: string | null; platformId: string | null; type: string; pending: boolean
  fundCode: string | null; fundName: string | null; amount: Amount | null; shares: Amount | null
  targetFundCode: string | null; targetFundName: string | null; targetAmount: Amount | null
}
type ActivityRange = { from?: string; through?: string; holdings?: boolean }

const fields: Record<string, FieldSpec> = { span: Q.span, through: Q.through }

export function toProductQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields, defaults: { [Q.span]: DEFAULT_SPAN } })
}

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

const productApi = {
  products: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Products>('/products', { base: BASE, params: toProductQuery(search), ...auth(signal) }),

  detail: (code: string, search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<ProductDetail>(`/funds/${encodeURIComponent(code)}/detail`, {
      base: BASE,
      params: toProductQuery(search),
      ...auth(signal),
    }),

  holderBuyPoints: (code: string, signal?: AbortSignal) =>
    pcRequest<Pick<DossierCharts, 'holderBuckets' | 'behavior' | 'holderYield' | 'holderNav'>>(
      `/funds/${encodeURIComponent(code)}/holder-buy-points`, { base: BASE, ...auth(signal) }),
  dossierCharts: (code: string, signal?: AbortSignal) =>
    pcRequest<DossierCharts>(`/funds/${encodeURIComponent(code)}/dossier-charts`, { base: BASE, ...auth(signal) }),

  activity: (code: string, range: ActivityRange, signal?: AbortSignal) =>
    pcRequest<Activity>(`/funds/${encodeURIComponent(code)}/activity`, { base: BASE, params: range, ...auth(signal) }),

}

const productKeys = {
  products: (search: Record<string, unknown>) => listKey('products', toProductQuery(search)),
  detail: (code: string, search: Record<string, unknown>) =>
    listKey(`funds/${code}/detail`, toProductQuery(search)),
  activity: (code: string, range: ActivityRange) => listKey(`funds/${code}/activity`, range),
}

export const productQueries = {
  creatorActivity: () => queryOptions({
    queryKey: ['overviews', 'creator-activity'],
    queryFn: ({ signal }) => pcRequest<{ from: string | null; through: string | null; rows: CreatorOperation[] }>(
      '/overviews/creator-activity', { base: BASE, ...auth(signal) }),
  }),
  etfCloses: (codes: string[]) => queryOptions({
    queryKey: ['funds', 'etf-closes', codes],
    enabled: codes.length > 0,
    staleTime: 60_000,
    queryFn: ({ signal }) => pcRequest<EtfClose[]>('/funds/etf-closes', {
      base: BASE, params: { codes: codes.join(',') }, ...auth(signal),
    }),
  }),

  nav: (code: string, antWealthOnly = false) => queryOptions({
    queryKey: ['funds', code, 'nav', antWealthOnly],
    queryFn: ({ signal }) => pcRequest<NavSeries>(`/funds/${encodeURIComponent(code)}/nav`, {
      base: BASE,
      params: antWealthOnly ? { antWealthOnly } : undefined,
      ...auth(signal),
    }),
    refetchInterval: query => query.state.status === 'success' && query.state.data?.refreshing ? 5_000 : false,
  }),

  holdingsSummary: (owner?: string) => queryOptions({
    queryKey: ['holdings', 'summary', owner ?? null],
    queryFn: ({ signal }) => pcRequest<HoldingSummary>('/holdings/summary', { base: BASE, params: { owner }, ...auth(signal) }),
  }),

  products: (search: Record<string, unknown> = {}) => queryOptions({
    queryKey: productKeys.products(search),
    queryFn: ({ signal }) => productApi.products(search, signal),
  }),

  /** 基金详情的运营动态固定使用默认 30 天。 */
  detail: (code: string) => queryOptions({
    queryKey: productKeys.detail(code, {}),
    queryFn: ({ signal }) => productApi.detail(code, {}, signal),
  }),

  annualBenchmarks: (code: string) => queryOptions({
    queryKey: ['funds', code, 'annual-benchmarks'],
    queryFn: ({ signal }) => pcRequest<BenchmarkLine[]>(`/funds/${encodeURIComponent(code)}/annual-benchmarks`, {
      base: BASE, ...auth(signal),
    }),
  }),
  holderBuyPoints: (code: string) => queryOptions({
    queryKey: ['funds', code, 'holder-buy-points'],
    queryFn: ({ signal }) => productApi.holderBuyPoints(code, signal),
  }),
  dossierCharts: (code: string) => queryOptions({
    queryKey: ['funds', code, 'dossier-charts'],
    queryFn: ({ signal }) => productApi.dossierCharts(code, signal),
  }),

  activity: (code: string, range: ActivityRange) => queryOptions({
    queryKey: productKeys.activity(code, range),
    enabled: Boolean(code),
    queryFn: ({ signal }) => productApi.activity(code, range, signal),
  }),
}
