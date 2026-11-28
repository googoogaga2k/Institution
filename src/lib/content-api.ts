/**
 * 机构端 PC · 内容传播资源（RESTful）。
 *
 * GET /portal/pc/contents/exposures?kind=fund|company。
 */
import type { ProductEvidence } from './sentiment-api'
import type { CreatorPost } from './creator-api'
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import { Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

export type TrendPoint = { date: string | null; views: number | null }
export type FundExposure = {
  fundCode: string
  posts: number | null
  views: number | null
  reads: number | null
  interactions: number | null
  trend: TrendPoint[]
}
export type CompanyExposure = {
  owner: string
  posts: number | null
  reads: number | null
  interactions: number | null
  platforms: string[]
  topCreators: string[]
}
export type Exposures = {
  from: string
  through: string
  kind: 'fund' | 'company'
  connected: boolean
  note: string | null
  funds: FundExposure[]
  companies: CompanyExposure[]
}

const exposureFields: Record<string, FieldSpec> = { kind: Q.kind, owner: Q.owner, fundCode: Q.fundCode, through: Q.through }

export function toExposureQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: exposureFields })
}

export type CooperationWorkItem = {
  postId: string
  title: string
  publishedAt: string | null
  publishUrl: string | null
  hasProof: boolean
  reads: number | null
  interactions: number | null
}

export type CreatorCooperationSummary = {
  publishedCount: number
  proofCount: number
  recentWorks: CooperationWorkItem[]
}

export type CreatorContentComparison = {
  visible: boolean; from: string; through: string
  creators: {
    id: string
    count: number
    readSamples: number
    medianReads: number | null
    recent: CreatorPost[]
    cooperation?: CreatorCooperationSummary | null
  }[]
}

/** 基金讨论区原帖（持有人自己发的，区别于达人内容）。 */
export type FundDiscussion = {
  feedId: string
  feedType: string | null
  authorNick: string | null
  authorAvatar: string | null
  creatorId: string | null
  publishTime: string | null
  title: string | null
  content: string | null
  mediaUrls: string[]
  replyCount: number | null
  praiseCount: number | null
  readCount: number | null
  sticky: boolean
  replies: { author: string | null; content: string; publishedAt: string | null }[]
}

export type FundDiscussionPage = { items: FundDiscussion[]; nextBefore: string | null }

export type FundChannel = {
  contentVisible: boolean
  holders: number | null
  reportDate: string | null
  posts: CreatorPost[]
  relatedPosts: ProductEvidence[]
}

export const contentApi = {
  creatorComparison: (ids: string[], platform: string, fund: string | undefined, signal?: AbortSignal) =>
    pcRequest<CreatorContentComparison>('/contents/creator-compare', {
      base: BASE, params: {ids: ids.join(','), platform, fund}, token: session.get()?.token, signal,
    }),
  fundChannel: (code: string, signal?: AbortSignal) =>
    pcRequest<FundChannel>(
      `/funds/${encodeURIComponent(code)}/channel-evidence`, { base: BASE, token: session.get()?.token, signal }),
  fundDiscussions: (code: string, before: string | null, signal?: AbortSignal) =>
    pcRequest<FundDiscussionPage>(`/funds/${encodeURIComponent(code)}/discussions`, {
      base: BASE, params: { before: before ?? undefined }, token: session.get()?.token, signal,
    }),
  exposures: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Exposures>('/contents/exposures', {
      base: BASE,
      params: toExposureQuery(search),
      token: session.get()?.token,
      signal,
    }),
}

export const contentKeys = {
  exposures: (search: Record<string, unknown>) => listKey('contents/exposures', toExposureQuery(search)),
}
