/**
 * 机构端 PC · 市场行情的取数层。
 *
 * 与 `@/lib/api`（认证）同一个后端前缀 `/portal/pc`，同样使用 `{ code, msg, data }` 信封：
 * code=200 取 data，401 表示登录态失效（清会话回登录页），其余用 msg 当可展示文案。
 * 分页接口（资讯）返回的是 `TableDataInfo`：`{ total, rows, code, msg }`，没有 data 字段，
 * 这里按「有 data 就取 data，没有就把整个信封当结果」处理，前端不用为两类接口写两套解析。
 *
 * 口径约定：金额单位元、涨跌幅是百分数、拿不到的字段是 null（不是 0）。
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { pcRequest, type PcRequestOptions } from '@/lib/api'
import { session } from '@/lib/session'

const BASE = '/portal/pc/market'

// ---------------------------------------------------------------- 类型（与后端 VO 一一对应）

export type FundRef = {
  code: string
  name: string
  company: string | null
  fundType: string | null
  sizeYuan: number | null
  self: boolean
}

export type IndexTrendPoint = { date: string; close: number }

export type IndexCard = {
  code: string
  name: string
  close: number | null
  changePct: number | null
  change: number | null
  amountYuan: number | null
  trend: IndexTrendPoint[]
  quoteTime: string | null
}

export type Breadth = {
  total: number | null
  up: number | null
  down: number | null
  flat: number | null
  limitUp: number | null
  limitDown: number | null
  upRatio: number | null
}

export type MarketFlow = {
  turnoverYuan: number | null
  mainNetYuan: number | null
}

export type MarketOverview = {
  tradeDate: string
  phaseText: string
  asOf: string
  indices: IndexCard[]
  breadth: Breadth | null
  flow: MarketFlow
}

export type Periods = {
  d0: number | null
  d5: number | null
  d10: number | null
  d20: number | null
  d60: number | null
  w52: number | null
  ytd: number | null
}

export type SectorRow = {
  code: string
  name: string
  type: string | null
  pct: number | null
  amountYuan: number | null
  netInflowYuan: number | null
  mainInflowYuan: number | null
  mainInflow5dYuan: number | null
  mainInflow20dYuan: number | null
  turnover: number | null
  upCount: number | null
  downCount: number | null
  totalCount: number | null
  leaderName: string | null
  leaderCode: string | null
  leaderPct: number | null
  periods: Periods | null
  relatedFunds: FundRef[]
  relatedFundCount: number
}

export type SectorBoard = {
  type: 'industry' | 'concept'
  typeText: string
  tradeTime: string | null
  total: number
  totalInflowYuan: number | null
  rows: SectorRow[]
}

export type NewsRef = {
  id: string
  title: string
  publishedAt: string | null
}

export type SectorDetail = {
  row: SectorRow
  relatedFundBasis: string
  relatedNews: NewsRef[]
}

export type ThemeRow = {
  name: string
  heat: number | null
  heatRank: number | null
  rankDelta: number | null
  state: string | null
  changePct: number | null
  newsCount: number | null
  sentimentPos: number | null
  sentimentNeg: number | null
  driver: NewsRef | null
  relatedFunds: FundRef[]
}

export type Themes = { asOf: string; rows: ThemeRow[] }

export type MarketNewsRow = {
  id: string
  title: string
  publishedAt: string | null
  sentiment: string | null
  sentimentScore: number | null
  tags: string[]
  relatedFunds: FundRef[]
}

export type MarketNewsDetail = {
  id: string
  title: string
  publishedAt: string | null
  summary: string | null
  paragraphs: string[]
  sentiment: string | null
  sentimentScore: number | null
  tags: string[]
  relatedFunds: FundRef[]
}

export type TagOption = { value: string; count: number }

export type TrackRow = {
  theme: string
  total: number
  our: number
  peers: number
  avgReturn1y: number | null
  bestRankNo: number | null
  bestRankCount: number | null
  sampleFunds: FundRef[]
}

export type Tracks = { asOf: string; basis: string; scope: string; rows: TrackRow[] }

export type BlockState = { key: string; label: string; at: string | null; revision: number | string; ageSeconds: number; stale: boolean }
export type MarketStatus = {
  serverTime: string | null
  tradeDate: string
  phase: string | null
  phaseText: string | null
  trading: boolean
  syncing: boolean
  blocks: BlockState[]
}

export type Paged<T> = { total: number; rows: T[] }
export type MarketRefreshBlock = 'quotes' | 'news' | 'hotspots'

// ---------------------------------------------------------------- 归一化

/**
 * 后端把所有 BigDecimal 序列化成**字符串**（框架级 Jackson 配置，避免 JS 精度丢失），
 * 所以金额、比率、点位到手都是 `"3634.35"` 这种形态。若直接丢给 `Number.isFinite`，
 * 全站涨跌与点位都会变成「—」。
 *
 * 这里在取数层统一转成 number：页面只处理 number | null，不散落 `Number(x)`。
 * 不做通用深遍历——基金代码 `"000001"` 也是字符串，误转会把前导零吃掉。
 */
const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

type Raw = Record<string, any>

function fundRef(raw: Raw): FundRef {
  return {
    code: String(raw.code ?? ''),
    name: String(raw.name ?? ''),
    company: raw.company ?? null,
    fundType: raw.fundType ?? null,
    sizeYuan: num(raw.sizeYuan),
    self: Boolean(raw.self),
  }
}

function periods(raw: Raw | null): Periods | null {
  if (!raw) return null
  return {
    d0: num(raw.d0), d5: num(raw.d5), d10: num(raw.d10),
    d20: num(raw.d20), d60: num(raw.d60), w52: num(raw.w52), ytd: num(raw.ytd),
  }
}

function sectorRow(raw: Raw): SectorRow {
  return {
    code: String(raw.code ?? ''),
    name: String(raw.name ?? ''),
    type: raw.type ?? null,
    pct: num(raw.pct),
    amountYuan: num(raw.amountYuan),
    netInflowYuan: num(raw.netInflowYuan),
    mainInflowYuan: num(raw.mainInflowYuan),
    mainInflow5dYuan: num(raw.mainInflow5dYuan),
    mainInflow20dYuan: num(raw.mainInflow20dYuan),
    turnover: num(raw.turnover),
    upCount: num(raw.upCount),
    downCount: num(raw.downCount),
    totalCount: num(raw.totalCount),
    leaderName: raw.leaderName ?? null,
    leaderCode: raw.leaderCode ?? null,
    leaderPct: num(raw.leaderPct),
    periods: periods(raw.periods),
    relatedFunds: (raw.relatedFunds ?? []).map(fundRef),
    relatedFundCount: num(raw.relatedFundCount) ?? 0,
  }
}

function newsRow(raw: Raw): MarketNewsRow {
  return {
    id: String(raw.id ?? ''),
    title: String(raw.title ?? ''),

    publishedAt: raw.publishedAt ?? null,

    sentiment: raw.sentiment ?? null,
    sentimentScore: num(raw.sentimentScore),
    tags: raw.tags ?? [],

    relatedFunds: (raw.relatedFunds ?? []).map(fundRef),
  }
}

// ---------------------------------------------------------------- 请求

type Options = Pick<PcRequestOptions, 'params' | 'method' | 'signal' | 'timeoutMs'>

async function call<T>(path: string, options: Options = {}): Promise<T> {
  // 信封解析、超时、401 广播与认证接口共用 lib/api.ts 的 pcRequest
  return pcRequest<T>(path, {
    base: BASE,
    method: options.method,
    params: options.params,
    timeoutMs: options.timeoutMs,
    signal: options.signal,
    token: session.get()?.token,
  })
}

// ---------------------------------------------------------------- 端点

export const marketApi = {
  overview: async (fresh: boolean, signal?: AbortSignal): Promise<MarketOverview> => {
    const raw = await call<Raw>('/overview', { params: { fresh: fresh || undefined }, signal })
    const breadth = raw.breadth
    return {
      tradeDate: raw.tradeDate ?? '',
      phaseText: raw.phaseText ?? '',
      asOf: raw.asOf ?? '',
      indices: (raw.indices ?? []).map((item: Raw) => ({
        code: String(item.code ?? ''),
        name: String(item.name ?? ''),
        close: num(item.close),
        changePct: num(item.changePct),
        change: num(item.change),
        amountYuan: num(item.amountYuan),
        trend: (item.trend ?? []).flatMap((point: Raw) => {
          const date = point?.date
          const close = num(point?.close)
          return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && close !== null
            ? [{ date, close }]
            : []
        }),
        quoteTime: item.quoteTime ?? null,
      })),
      breadth: breadth
        ? {
            total: num(breadth.total),
            up: num(breadth.up),
            down: num(breadth.down),
            flat: num(breadth.flat),
            limitUp: num(breadth.limitUp),
            limitDown: num(breadth.limitDown),
            upRatio: num(breadth.upRatio),
          }
        : null,
      flow: {
        turnoverYuan: num(raw.flow?.turnoverYuan),
        mainNetYuan: num(raw.flow?.mainNetYuan),

      },

    }
  },
  sectors: async (
    params: { type: 'industry' | 'concept'; keyword?: string; sort?: string; order?: 'asc' | 'desc' },
    signal?: AbortSignal,
  ): Promise<SectorBoard> => {
    const raw = await call<Raw>('/sectors', { params, signal })
    return {
      type: raw.type === 'concept' ? 'concept' : 'industry',
      typeText: raw.typeText ?? '',
      tradeTime: raw.tradeTime ?? null,


      total: num(raw.total) ?? 0,
      totalInflowYuan: num(raw.totalInflowYuan),
      rows: (raw.rows ?? []).map(sectorRow),
    }
  },
  sectorDetail: async (code: string, type: 'industry' | 'concept', signal?: AbortSignal): Promise<SectorDetail> => {
    const raw = await call<Raw>(`/sectors/${encodeURIComponent(code)}`, { params: { type }, signal })
    return {
      row: sectorRow(raw.row ?? {}),
      relatedFundBasis: raw.relatedFundBasis ?? '',
      relatedNews: raw.relatedNews ?? [],
    }
  },
  themes: async (limit: number, signal?: AbortSignal): Promise<Themes> => {
    const raw = await call<Raw>('/themes', { params: { limit }, signal })
    return {
      asOf: raw.asOf ?? '',
      rows: (raw.rows ?? []).map((item: Raw) => ({
        name: String(item.name ?? ''),
        heat: num(item.heat),
        heatRank: num(item.heatRank),
        rankDelta: num(item.rankDelta),
        state: item.state ?? null,
        changePct: num(item.changePct),
        newsCount: num(item.newsCount),

        sentimentPos: num(item.sentimentPos),
        sentimentNeg: num(item.sentimentNeg),
        driver: item.driver ?? null,
        relatedFunds: (item.relatedFunds ?? []).map(fundRef),
      })),
    }
  },
  news: async (
    params: { keyword?: string; tag?: string; span?: number; channel?: string; pageNum: number; pageSize: number },
    signal?: AbortSignal,
  ): Promise<Paged<MarketNewsRow>> => {
    const raw = await call<Raw>('/news', { params, signal })
    return { total: num(raw.total) ?? 0, rows: (raw.rows ?? []).map(newsRow) }
  },
  newsTags: (days: number, signal?: AbortSignal) => call<TagOption[]>('/news/tags', { params: { days }, signal }),
  newsDetail: async (id: string, signal?: AbortSignal): Promise<MarketNewsDetail> => {
    const raw = await call<Raw>(`/news/${encodeURIComponent(id)}`, { signal })
    return {
      id: String(raw.id ?? ''),
      title: String(raw.title ?? ''),

      publishedAt: raw.publishedAt ?? null,

      summary: raw.summary ?? null,
      paragraphs: raw.paragraphs ?? [],
      sentiment: raw.sentiment ?? null,
      sentimentScore: num(raw.sentimentScore),
      tags: raw.tags ?? [],
      relatedFunds: (raw.relatedFunds ?? []).map(fundRef),
    }
  },
  tracks: async (scope: string, signal?: AbortSignal): Promise<Tracks> => {
    const raw = await call<Raw>('/tracks', { params: { scope }, signal })
    return {
      asOf: raw.asOf ?? '',
      basis: raw.basis ?? '',
      scope: raw.scope ?? scope,
      rows: (raw.rows ?? []).map((item: Raw) => ({
        theme: String(item.theme ?? ''),
        total: num(item.total) ?? 0,
        our: num(item.our) ?? 0,
        peers: num(item.peers) ?? 0,
        avgReturn1y: num(item.avgReturn1y),
        bestRankNo: num(item.bestRankNo),
        bestRankCount: num(item.bestRankCount),
        sampleFunds: (item.sampleFunds ?? []).map(fundRef),
      })),
    }
  },
  status: (signal?: AbortSignal) => call<MarketStatus>('/status', { signal }),
  refresh: (block: MarketRefreshBlock) =>
    call<{ baseline: Record<string, number | string>; status: MarketStatus }>('/refresh', {
      params: { block },
      method: 'POST',
      timeoutMs: block === 'news' ? 20_000 : undefined,
    }),
}

// ---------------------------------------------------------------- hooks

export const marketKeys = {
  overview: () => ['market', 'overview'] as const,
  sectors: (params: unknown) => ['market', 'sectors', params] as const,
  sectorDetail: (code: string, type: string) => ['market', 'sector', code, type] as const,
  themes: (limit: number) => ['market', 'themes', limit] as const,
  news: (params: unknown) => ['market', 'news', params] as const,
  newsTags: (days: number) => ['market', 'news-tags', days] as const,
  newsDetail: (id: string) => ['market', 'news-detail', id] as const,
  tracks: (scope: string) => ['market', 'tracks', scope] as const,
  status: () => ['market', 'status'] as const,
}

/** 概览：盘中 30 秒、休市 5 分钟自动刷一次，页面不自己定时 */
export function useMarketOverview() {
  return useQuery({
    queryKey: marketKeys.overview(),
    queryFn: ({ signal }) => marketApi.overview(false, signal),
    staleTime: 30_000,
    refetchInterval: query => (query.state.data?.phaseText === '交易中' ? 30_000 : 300_000),
  })
}

export function useSectorBoard(params: {
  type: 'industry' | 'concept'
  keyword?: string
  sort?: string
  order?: 'asc' | 'desc'
}) {
  return useQuery({
    queryKey: marketKeys.sectors(params),
    queryFn: ({ signal }) => marketApi.sectors(params, signal),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
}

export function useSectorDetail(code: string | null, type: 'industry' | 'concept') {
  return useQuery({
    queryKey: marketKeys.sectorDetail(code ?? '', type),
    queryFn: ({ signal }) => marketApi.sectorDetail(code!, type, signal),
    enabled: Boolean(code),
    staleTime: 60_000,
  })
}

export function useThemes(limit = 20) {
  return useQuery({
    queryKey: marketKeys.themes(limit),
    queryFn: ({ signal }) => marketApi.themes(limit, signal),
    staleTime: 120_000,
  })
}

/** 资讯：翻页用无限查询，页面上「加载更多」直接追加，不需要页码状态 */
export function useMarketNews(
  params: { keyword?: string; tag?: string; span?: number; channel?: string },
  pageSize = 50,
) {
  return useInfiniteQuery({
    queryKey: marketKeys.news({ ...params, pageSize }),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      marketApi.news({ ...params, pageNum: pageParam as number, pageSize }, signal),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.rows.length, 0)
      return loaded < last.total ? pages.length + 1 : undefined
    },
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useNewsTags(days = 30) {
  return useQuery({
    queryKey: marketKeys.newsTags(days),
    queryFn: ({ signal }) => marketApi.newsTags(days, signal),
    staleTime: 600_000,
  })
}

export function useNewsDetail(id: string | null) {
  return useQuery({
    queryKey: marketKeys.newsDetail(id ?? ''),
    queryFn: ({ signal }) => marketApi.newsDetail(id!, signal),
    enabled: Boolean(id),
    staleTime: 600_000,
  })
}

export function useTracks(scope: string) {
  return useQuery({
    queryKey: marketKeys.tracks(scope),
    queryFn: ({ signal }) => marketApi.tracks(scope, signal),
    staleTime: 300_000,
  })
}

export function useMarketStatus() {
  return useQuery({
    queryKey: marketKeys.status(),
    queryFn: ({ signal }) => marketApi.status(signal),
    staleTime: 30_000,
  })
}

const affectedResources: Record<string, readonly string[]> = {
  quote: ['overview', 'sectors', 'sector', 'themes'],
  news: ['news', 'news-tags', 'news-detail', 'sector', 'themes'],
  hotspot: ['themes'],
}

/** 只重取版本已变化的来源所对应的资源，状态由刷新响应直接更新。 */
export function useRefreshMarket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (block: MarketRefreshBlock) => {
      const result = await marketApi.refresh(block)
      const statusKey = marketKeys.status()
      await queryClient.cancelQueries({ queryKey: statusKey, exact: true })
      const status = result.status
      queryClient.setQueryData(statusKey, status)

      const affected = new Set(
        status.blocks
          .filter(item => Number(item.revision) > Number(result.baseline[item.key]))
          .flatMap(item => affectedResources[item.key] ?? []),
      )
      if (affected.size > 0) {
        await queryClient.invalidateQueries({
          predicate: ({ queryKey }) => queryKey[0] === 'market' && typeof queryKey[1] === 'string' && affected.has(queryKey[1]),
        })
      }
      if (block === 'news' && status.syncing) return 'syncing'
      return affected.size > 0 ? 'updated' : 'unchanged'
    },
  })
}
