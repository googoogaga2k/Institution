/**
 * 机构端 PC · 同业观察资源（RESTful）。
 *
 * GET /portal/pc/peers/rank、/peers/funds、/peers/matrix、/companies/{owner}。
 * 只声明后端真实消费的筛选；未采集字段（return1y / rankNo / holders / net30 / reads）为 null。
 */
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import { DEFAULT_SPAN, Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

export type Amount = string | number

export type RankRow = {
  code: string
  name: string | null
  owner: string | null
  isUs: boolean
  aumYuan: Amount | null
  return1y: Amount | null
  rankNo: number | null
  rankCount: number | null
}

/** truncated=true 时 rows 是候选集内的排序结果，不是全市场完整排名。 */
export type Rank = { anchorDate: string | null; sort: string; truncated: boolean; rows: RankRow[] }
export type FundRow = {
  code: string
  name: string | null
  owner: string | null
  category: string | null
  isUs: boolean
}
export type CompanyRow = { owner: string; companyId: string | null; fundCount: number; isUs: boolean; listedAumYuan: Amount | null }
export type Directory = {
  dir: 'funds' | 'companies'
  anchorDate: string | null
  total: number
  pageNum: number
  pageSize: number
  funds: FundRow[]
  companies: CompanyRow[]
}

export type MatrixRow = RankRow & {
  holders: number | null
  net30: Amount | null
  reads: number | null
}
export type Matrix = { anchorDate: string | null; rows: MatrixRow[] }
export type Company = { owner: string; anchorDate: string | null; isUs: boolean; funds: RankRow[] }
export type DailyNavRow = {
  code: string; name: string | null; owner: string | null; category: string | null
  isUs: boolean; unitNav: Amount | null; changePct: Amount
}
export type DailyNavRank = {
  date: string | null; category: string | null; categories: string[]; covered: number; total: number; page: number; pageSize: number
  history: Record<string, { date: string; value: Amount }[]>
  gainers: DailyNavRow[]; losers: DailyNavRow[]; rows: DailyNavRow[]
}

export type PlazaFund = {
  code: string; name: string | null; company: string | null; category: string | null; isUs: boolean
  aum: Amount | null; unitNav: Amount | null; changePct: Amount | null; navDate: string | null
  return1y: Amount | null; returnDate: string | null; rankNo: number | null; rankCount: number | null
  antHolders: number | null; holderDate: string | null; antPosts: number | null; antReads: number | null
  subscriptionUserCnt: number | null; visitWeekUserCnt: number | null
}
export type FundPlatform = { id: string; name: string; code: string }
export type FundPlatformPoint = {
  code: string; platformId: string; date: string
  holders: number | null; pageViews: number | null; impressions: number | null; repeatBuyers: number | null
}
export type PlatformTrends = { from: string; through: string; platforms: FundPlatform[]; rows: FundPlatformPoint[] }
export type FundPlazaResult = {
  rows: PlazaFund[]; total: number; companyCount: number; page: number; pageSize: number
  companies: string[]; categories: string[]; platforms: FundPlatform[]
}

function toPlazaQuery(search: Record<string, unknown>) {
  return toApiQuery(search, { fields: {
    q: Q.q, company: Q.company, category: Q.category, platform: Q.platform, sort: Q.sort,
    holderBand: 'holderBand', readBand: 'readBand', self: 'self', pageNum: Q.pageNum,
  } })
}

const rankFields: Record<string, FieldSpec> = { q: Q.q, company: Q.company, sort: Q.sort, self: 'self' }
const fundsFields: Record<string, FieldSpec> = {
  dir: Q.dir,
  q: Q.q,
  owner: Q.owner,
  category: Q.category,
  theme: 'theme',
  self: 'self',
  pageNum: Q.pageNum,
  pageSize: Q.pageSize,
}

function toDailyNavQuery(filters: Record<string, unknown>) {
  return toApiQuery(filters, { fields: { date: Q.date, category: Q.category, self: 'self', dir: Q.dir, sort: Q.sort, pageNum: Q.pageNum } })
}
const matrixFields: Record<string, FieldSpec> = { codes: Q.codes, span: Q.span }

export function toRankQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: rankFields })
}

export function toFundsQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: fundsFields })
}

export function toMatrixQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: matrixFields, defaults: { [Q.span]: DEFAULT_SPAN } })
}

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

export const peerApi = {
  companyDisclosures: (owner: string, platform: string, signal?: AbortSignal) =>
    pcRequest<PlatformTrends>('/peers/company-disclosures', { base: BASE, params: { owner, platform }, ...auth(signal) }),
  platformTrends: (codes: string[], signal?: AbortSignal, previousPeriod = false) =>
    pcRequest<PlatformTrends>('/peers/platform-trends', { base: BASE, params: { codes: codes.join(','), previousPeriod: previousPeriod || undefined }, ...auth(signal) }),
  plaza: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<FundPlazaResult>('/peers/plaza', { base: BASE, params: toPlazaQuery(search), timeoutMs: 30_000, ...auth(signal) }),
  dailyNav: (filters: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<DailyNavRank>('/peers/daily-nav', { base: BASE, params: toDailyNavQuery(filters), ...auth(signal) }),
  rank: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Rank>('/peers/rank', { base: BASE, params: toRankQuery(search), ...auth(signal) }),

  funds: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Directory>('/peers/funds', { base: BASE, params: toFundsQuery(search), ...auth(signal) }),

  matrix: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Matrix>('/peers/matrix', { base: BASE, params: toMatrixQuery(search), timeoutMs: 30_000, ...auth(signal) }),

  company: (owner: string, signal?: AbortSignal) =>
    pcRequest<Company>(`/companies/${encodeURIComponent(owner)}`, { base: BASE, ...auth(signal) }),
}

export const peerKeys = {
  platformTrends: (codes: string[]) => ['peers', 'platform-trends', codes] as const,
  plaza: (search: Record<string, unknown>) => listKey('peers/plaza', toPlazaQuery(search)),
  dailyNav: (filters: Record<string, unknown>) => listKey('peers/daily-nav', toDailyNavQuery(filters)),
  rank: (search: Record<string, unknown>) => listKey('peers/rank', toRankQuery(search)),
  funds: (search: Record<string, unknown>) => listKey('peers/funds', toFundsQuery(search)),
  matrix: (search: Record<string, unknown>) => listKey('peers/matrix', toMatrixQuery(search)),
  company: (owner: string) => ['companies', owner] as const,
}
