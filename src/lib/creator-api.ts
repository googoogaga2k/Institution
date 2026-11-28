/**
 * 机构端 PC · 达人资源（RESTful）。
 *
 * GET /portal/pc/creators、/creators/{id}、/creators/{id}/feed。
 * 只声明后端真实消费的筛选；默认值不进 URL，
 * queryKey 含全部筛选参数。
 */
import { pcRequest } from '@/lib/api'
import type { HoldingSummary } from '@/lib/product-api'
import { session } from '@/lib/session'
import { DEFAULT_SPAN, Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

export type Amount = string | number

export type CreatorRow = {
  avatarUrl: string | null
  id: string
  name: string | null
  accountId: string | null
  fans: string | null
  styleTags: string | null
  accountAttr: string | null
  updated: string | null
  trades: number
  net: Amount
  holdingFunds: HoldingFund[]
  holdingDate: string | null
  ownHolding: Amount | null
  ownTrades: Array<{date: string; type: string; code: string; name: string | null; amount: Amount | null; priorHoldingDate: string | null}>
  latestOperation: Operation | null
  platforms: (Pick<CreatorPlatform, 'id' | 'name'> & { fans: number | null; trades: number | null; holdingAmount: Amount | null })[]
  assessment: CreatorAssessment | null
}

export type Candidate = Pick<CreatorRow, 'id' | 'name' | 'fans' | 'styleTags' | 'accountAttr'> & {
  buys: number
  latestBuy: string | null
  holdingDate: string | null
}
export type Candidates = { fundCode: string; through: string | null; rows: Candidate[] }

export type HoldingFund = { code: string; name: string | null; company: string | null; amount: Amount | null; dayProfit: Amount | null; holdProfit: Amount | null; holdRate: Amount | null }
export type CreatorPlatform = { id: string; name: string; interactionsAvailable: boolean }
export type CreatorAssessment = { rating: string | null; risk: string | null }
export type Creators = {
  total: number
  rows: CreatorRow[]
  netByDay: { date: string; net: Amount | null }[]
  holdings: HoldingSummary | null
  filterOptions: { platforms: CreatorPlatform[]; styles: string[] }
}
export type CreatorDirectoryEntry = Pick<CreatorRow, 'id' | 'name' | 'fans' | 'avatarUrl' | 'assessment' | 'platforms'> & {
  latestOperationDate: string | null
  hasOwnBuy: boolean
}
export type CreatorDirectory = { version: string; rows: CreatorDirectoryEntry[]; filterOptions: Creators['filterOptions'] }
export type Operation = {
  id: string
  date: string | null
  type: string | null
  fundCode: string | null
  fundName: string | null
  amount: Amount | null
  shares: Amount | null
  targetFundCode: string | null
  targetFundName: string | null
  targetAmount: Amount | null
  rawType?: string | null
  pending?: boolean
}
export type Holding = { fundCode: string | null; fundName: string | null; amount: Amount; date: string | null; dayProfit: Amount | null; holdProfit: Amount | null; holdRate: Amount | null; company: string | null }
export type FundHolder = Pick<CreatorRow, 'id' | 'name' | 'avatarUrl' | 'styleTags' | 'accountAttr' | 'assessment'> & {
  date: string
  amount: Amount | null
  platform: string | null
}
export type PerformanceAxis = { radius: number | null; value: number | null }
export type CreatorPerformance = { profit: PerformanceAxis; risk: PerformanceAxis; positive: PerformanceAxis; curve: { time: string; value: number }[] }
export type CreatorDetail = Omit<CreatorRow, 'trades' | 'net' | 'holdingFunds' | 'platforms' | 'ownHolding' | 'ownTrades'> & {
  holdings: Holding[]; recent: Operation[]; performance: CreatorPerformance | null;
  performanceDate: string | null; footprints: Operation[]; footprintThrough: string | null
}
export type CreatorPost = {
  contentId: string
  bloggerId: string
  bloggerName: string | null
  source: string
  contentType: string | null
  title: string | null
  summary: string | null
  publishedAt: string | null
  observedAt: string | null
  readCount: number | null
  likeCount: number | null
  commentCount: number | null
  fundCodes: string[]
  targetUrl: string | null
}

export type CreatorActivity = {
  posts: number; interactions: number | null; likes: number; measuredLikes: number
  byDay: Record<string, number>; latest: CreatorPost; latestOwn: CreatorPost | null
}

export type CreatorFeed = { id: string; span: number; type: string; from: string | null; through: string | null; rows: Operation[]; posts: CreatorPost[] }
export type HoldingHistory = { periods: { date: string; positions: { code: string; name: string | null; amount: Amount }[] }[] }
export type FeedRow = {
  date: string | null
  bloggerId: string | null
  bloggerName: string | null
  type: string | null
  fundCode: string | null
  fundName: string | null
  amount: Amount
}
export type Feed = { span: number; type: string; rows: FeedRow[]; posts: CreatorPost[] }

const listFields: Record<string, FieldSpec> = {
  q: Q.q,
  sort: Q.sort,
  holdingFund: 'holdingFund',
  holdingOnly: 'holdingOnly',
  platform: Q.platform,
  style: 'style',
  fansBand: 'fansBand',
  rating: 'rating',
  risk: 'risk',
  ownPositions: 'ownPositions', ownBuys: 'ownBuys', candidateAttr: 'candidateAttr',
  pageNum: 'pageNum', pageSize: 'pageSize',
}
const feedFields: Record<string, FieldSpec> = { span: Q.span, type: Q.type }

export function toCreatorQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: listFields })
}

export function toCreatorFeedQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: feedFields, defaults: { [Q.span]: DEFAULT_SPAN } })
}

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

export const creatorApi = {
  portraits: (ids: string[], signal?: AbortSignal) =>
    pcRequest<Record<string, string>>('/creators/portraits', { base: BASE, params: { ids: ids.join(',') }, ...auth(signal) }),
  fundHolders: (codes: string[], signal?: AbortSignal) =>
    pcRequest<Record<string, FundHolder[]>>('/creators/fund-holders', {
      base: BASE, params: { codes: codes.join(',') }, ...auth(signal),
    }),
  holdingHistory: (id: string, signal?: AbortSignal) =>
    pcRequest<HoldingHistory>(`/creators/${encodeURIComponent(id)}/holding-history`, { base: BASE, ...auth(signal) }),
  candidates: (fundCode: string, signal?: AbortSignal) =>
    pcRequest<Candidates>('/creators/candidates', { base: BASE, params: { fundCode }, ...auth(signal) }),

  list: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Creators>('/creators', { base: BASE, params: { ...toCreatorQuery(search), summaries: false }, ...auth(signal) }),

  directory: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<CreatorDirectory>('/creators/directory', { base: BASE, params: toCreatorQuery(search), ...auth(signal) }),

  directoryRows: (ids: string[], holdingFund: string, signal?: AbortSignal) =>
    pcRequest<CreatorRow[]>('/creators/directory/rows', {
      base: BASE, params: { ids: ids.join(','), holdingFund: holdingFund || undefined }, ...auth(signal),
    }),

  activity: (span: number, signal?: AbortSignal) =>
    pcRequest<Record<string, CreatorActivity>>('/contents/creator-activity', { base: BASE, params: { span }, ...auth(signal) }),

  profile: (id: string, signal?: AbortSignal) =>
    pcRequest<CreatorDetail>(`/creators/${encodeURIComponent(id)}/profile`, { base: BASE, ...auth(signal) }),

  feed: (id: string, search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<CreatorFeed>(`/creators/${encodeURIComponent(id)}/feed`, {
      base: BASE,
      params: toCreatorFeedQuery(search),
      ...auth(signal),
    }),

  /** 跨达人聚合时间流：GET /portal/pc/feed?span=&type= */
  feedAll: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Feed>('/feed', { base: BASE, params: toCreatorFeedQuery(search), ...auth(signal) }),
}

export const creatorKeys = {
  fundHolders: (codes: string[]) => ['creators', 'fund-holders', codes] as const,
  holdingHistory: (id: string) => ['creators', id, 'holding-history'] as const,
  candidates: (fundCode: string) => ['creators', 'candidates', fundCode] as const,
  list: (search: Record<string, unknown>) => listKey('creators', toCreatorQuery(search)),
  detail: (id: string) => ['creators', id] as const,
  feed: (id: string, search: Record<string, unknown>) =>
    listKey(`creators/${id}/feed`, toCreatorFeedQuery(search)),
  feedAll: (search: Record<string, unknown>) => listKey('feed', toCreatorFeedQuery(search)),
}
