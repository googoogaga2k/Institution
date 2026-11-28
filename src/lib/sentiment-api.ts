/**
 * 机构端 PC · 舆情资源（RESTful）。
 *
 * GET /portal/pc/sentiments（游标分页）、/sentiments/analyses。
 * events 为 lktc_mkt_news 真实舆情流；subjects 主体归档未落地，恒为空数组。
 */
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import { DEFAULT_SPAN, Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

export type Scope = 'all' | 'company' | 'fund' | 'creator' | 'event'
export type ProductTone = 'positive' | 'neutral' | 'negative' | 'unrated'
export type ProductSource = 'community' | 'creator'
export const sentimentViews = [
  { value: 'company', label: '公司舆情总览' },
  { value: 'product', label: '基金产品舆情' },
  { value: 'sector', label: '板块赛道舆情' },
  { value: 'creator', label: '达人观点舆情' },
] as const
export const sentimentTopics = [
  { value: 'dividend', label: '红利' },
  { value: 'bonds', label: '债基' },
  { value: 'semiconductors', label: '半导体' },
  { value: 'resources', label: '有色资源' },
  { value: 'biotech', label: '创新药' },
  { value: 'gold', label: '黄金' },
] as const
export type SentimentView = (typeof sentimentViews)[number]['value']
export type SentimentTopic = (typeof sentimentTopics)[number]['value']
export type ProductEvidence = {
  ref: string; fundCode: string | null; platform: string; tone: ProductTone; type: string
  author: string | null; title: string | null; summary: string | null; url: string | null; publishedAt: string | null; observedAt: string | null
  readCount: number | null; commentCount: number | null
  signalType: string | null; signalNote: string | null
}
export type PostDetail = {
  body: string | null; images: string[]; comments: { author: string | null; content: string }[]; tags: string[]
  relationship: 'commissioned' | 'natural' | 'unknown'; orderIds: string[]
  likes: number | null; reposts: number | null
}
export type SentimentCreator = { id: string; name: string; relation: string; risk: string | null; riskNote: string | null }
export type ProductCount = { relationship: 'commissioned' | 'natural' | 'unknown'; platform: string; tone: ProductTone; source: ProductSource; total: number }
export type ProductFeed = {
  funds: { code: string; name: string }[]
  creators: SentimentCreator[]
  items: ProductEvidence[]
  counts: ProductCount[]
  previews: ProductEvidence[]
  marketAllowed: boolean; total: number; page: number; pages: number
}
export type ProductFilters = {
  view: SentimentView
  sample?: boolean
  topic?: SentimentTopic; creatorId?: string
  fundCode?: string; platform?: string; tone?: ProductTone; source?: ProductSource; q?: string
  sort?: `${'publishedAt' | 'readCount' | 'commentCount'}:${'asc' | 'desc'}`
  span: number; page: number
}
function platformPostParams({ view, span, page, sort, sample, topic, creatorId, fundCode, platform, tone, source, q }: ProductFilters) {
  return { view, span, page, sort, sample: sample || undefined, topic, creatorId, fundCode, platform, tone, source, q: q?.trim() || undefined }
}

export const isProductEvidenceRef = (value: unknown): value is string =>
  typeof value === 'string' && /^post:[1-9][0-9]{0,18}:[0-9]{6}$/.test(value)

export const productPlatforms = [
  { value: 'ant_wealth', label: '蚂蚁财富' },
  { value: 'jd_finance', label: '京东金融' },
  { value: 'tiantian', label: '天天基金吧' },
  { value: 'licaitong', label: '腾讯理财通' },
  { value: 'xueqiu', label: '雪球' },
  { value: 'xiaohongshu', label: '小红书' },
  { value: 'douyin', label: '抖音' },
  { value: 'weibo', label: '微博' },
  { value: 'bilibili', label: 'B站' },
  { value: 'eastmoney', label: '东方财富股吧' },
]
export type CompanySentimentOverview = {
  negativeToday: number; alert: boolean; negativePlatforms: { platform: string; total: number }[]
  keywords: { word: string; total: number }[]; evidence: ProductEvidence | null
}
export type HotSentimentFund = {
  fundCode: string; name: string; current: number; previous: number; change: number | null; negative: number
  judgment: string; trend: { day: string; total: number }[]; sources: { source: string; total: number }[]
}
export type SentimentActionStatus = 'open' | 'processing' | 'resolved'
export type SentimentAction = {
  id: string; kind: 'case' | 'watch'; subject: string; title: string; platform: string | null
  status: SentimentActionStatus | 'watching' | 'off'; updatedAt: string
}
export type SentimentWatchAlert = { creatorId: string; name: string; total: number }

/**
 * 各视图的监测对象规模，用于二级页签的计数徽标。
 * 后端接口 /sentiments/view-counts 未就绪前回落到 mock，数值按真实业务量级填充。
 */
export type SentimentViewCounts = { product: number; sector: number; creator: number }
export const SENTIMENT_VIEW_COUNTS_FALLBACK: SentimentViewCounts = { product: 48, sector: 12, creator: 326 }

/** 舆情预警订阅项：机构端按业务口径订阅，触发后走站内通知。 */
export type SentimentAlertRuleKey = 'company_negative' | 'product_negative' | 'creator_negative'
export type SentimentAlertRule = { key: SentimentAlertRuleKey; label: string; description: string; enabled: boolean }
export const SENTIMENT_ALERT_RULES_FALLBACK: SentimentAlertRule[] = [
  { key: 'company_negative', label: '本公司负面突增', description: '本公司相关负面声量较上一周期明显上升时提醒', enabled: true },
  { key: 'product_negative', label: '授权产品负面提及', description: '授权产品出现新增负面讨论时提醒', enabled: true },
  { key: 'creator_negative', label: '达人负面观点', description: '关注达人对本公司或产品给出负面观点时提醒', enabled: false },
]
export const productPlatformName = (code: string) => productPlatforms.find(platform => platform.value === code)?.label ?? code
export function isAlipayPostLink(value: string | null | undefined): value is string {
  if (!value) return false
  try {
    const url = new URL(value)
    const targets = url.searchParams.getAll('url')
    const apps = url.searchParams.getAll('appId')
    return url.protocol === 'alipays:' && url.host === 'platformapi' && !url.username && !url.password
      && url.pathname === '/startapp' && apps.length === 1 && apps[0] === '66666741'
      && targets.length === 1 && targets[0].startsWith('/www/commentDetails.html?')
  } catch { return false }
}
export type MarketEvent = { id: string; title: string; summary: string | null; sentiment: string | null; through: string; reports: number }
export type EventCoverage = { date: string; reports: number }
export type Subject = { id: string; name: string | null; kind: string | null; mentions: number | null }
/** category 对应后台 MktNews.category（公告类型），不是信息来源渠道。 */
export type SentimentEvent = {
  id: string
  title: string | null
  summary: string | null
  sentiment: string | null
  category: string | null
  publishTime: string | null
}
export type Feed = {
  scope: Scope
  connected: boolean
  note: string | null
  subjects: Subject[]
  events: SentimentEvent[]
  nextCursor: string | null
}

export type Tone = { positive: number; neutral: number; negative: number }
export type Analysis = {
  scope: Scope
  span: number
  sampleSize: number
  tone: Tone
  keywords: { word: string; count: number }[]
  positives: string[]
  negatives: string[]
  risks: string[]
  conclusion: string | null
}

const feedFields: Record<string, FieldSpec> = {
  scope: Q.scope,
  company: 'company',
  span: Q.span,
  sentiment: Q.sentiment,
  category: Q.category,
  fundCode: Q.fundCode,
  limit: Q.limit,
  cursor: Q.cursor,
}
const analysisFields: Record<string, FieldSpec> = { scope: Q.scope, span: Q.span, company: 'company', fundCode: Q.fundCode, sentiment: Q.sentiment }

export function toFeedQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: feedFields })
}

export function toAnalysisQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: analysisFields, defaults: { [Q.span]: DEFAULT_SPAN } })
}

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

export const sentimentApi = {
  companyOverview: (sample: boolean, signal?: AbortSignal) =>
    pcRequest<CompanySentimentOverview>('/sentiments/company-overview', { base: BASE, params: { sample }, ...auth(signal) }),
  hotFunds: (sample: boolean, fundCode?: string, signal?: AbortSignal) =>
    pcRequest<HotSentimentFund[]>('/sentiments/hot-funds', { base: BASE, params: { sample, fundCode }, ...auth(signal) }),
  hotTimeline: (sample: boolean, code: string, signal?: AbortSignal) =>
    pcRequest<ProductEvidence[]>(`/sentiments/hot-funds/${code}/timeline`, { base: BASE, params: { sample }, ...auth(signal) }),
  actions: (sample: boolean, signal?: AbortSignal) =>
    pcRequest<SentimentAction[]>('/sentiments/actions', { base: BASE, params: { sample }, ...auth(signal) }),
  watchAlerts: (sample: boolean, signal?: AbortSignal) =>
    pcRequest<SentimentWatchAlert[]>('/sentiments/watch-alerts', { base: BASE, params: { sample }, ...auth(signal) }),
  viewCounts: (sample: boolean, signal?: AbortSignal) =>
    pcRequest<SentimentViewCounts>('/sentiments/view-counts', { base: BASE, params: { sample }, ...auth(signal) }),
  alertRules: (sample: boolean, signal?: AbortSignal) =>
    pcRequest<SentimentAlertRule[]>('/sentiments/alert-rules', { base: BASE, params: { sample }, ...auth(signal) }),
  setAlertRule: (sample: boolean, key: SentimentAlertRuleKey, enabled: boolean) =>
    pcRequest<void>(`/sentiments/alert-rules/${key}`, { base: BASE, params: { sample }, method: 'PUT', body: { enabled }, ...auth() }),
  openCase: (sample: boolean, ref: string) =>
    pcRequest<void>('/sentiments/cases', { base: BASE, params: { sample }, method: 'POST', body: { ref }, ...auth() }),
  setCaseStatus: (sample: boolean, id: string, status: SentimentActionStatus) =>
    pcRequest<void>(`/sentiments/cases/${id}`, { base: BASE, params: { sample }, method: 'PUT', body: { status }, ...auth() }),
  setWatch: (sample: boolean, id: string, enabled: boolean) =>
    pcRequest<void>(`/sentiments/watches/${id}`, { base: BASE, params: { sample }, method: 'PUT', body: { enabled }, ...auth() }),
  platformPosts: (params: ProductFilters, signal?: AbortSignal) =>
    pcRequest<ProductFeed>('/sentiments/platform-posts', { base: BASE, params: platformPostParams(params), ...auth(signal) }),
  postDetail: (postId: string, view: SentimentView, sample: boolean, signal?: AbortSignal) =>
    pcRequest<PostDetail>(`/sentiments/platform-posts/${postId}`, { base: BASE, params: { view, sample }, ...auth(signal) }),
  productEvidence: (ref: string, signal?: AbortSignal) =>
    pcRequest<ProductEvidence>('/sentiments/products/evidence', { base: BASE, params: { ref }, ...auth(signal) }),
  events: (span: number, signal?: AbortSignal) =>
    pcRequest<MarketEvent[]>('/sentiments/events', { base: BASE, params: { span }, ...auth(signal) }),
  coverage: (id: string, signal?: AbortSignal) =>
    pcRequest<EventCoverage[]>(`/sentiments/events/${encodeURIComponent(id)}/coverage`, { base: BASE, ...auth(signal) }),
  feed: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Feed>('/sentiments', { base: BASE, params: toFeedQuery(search), ...auth(signal) }),

  analyses: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Analysis>('/sentiments/analyses', { base: BASE, params: toAnalysisQuery(search), ...auth(signal) }),
}

export const sentimentKeys = {
  actions: (actor: string | undefined, sample: boolean) => ['sentiments', 'actions', actor, sample] as const,
  watchAlerts: (actor: string | undefined, sample: boolean) => ['sentiments', 'watch-alerts', actor, sample] as const,
  viewCounts: (actor: string | undefined, sample: boolean) => ['sentiments', 'view-counts', actor, sample] as const,
  alertRules: (actor: string | undefined, sample: boolean) => ['sentiments', 'alert-rules', actor, sample] as const,
  platformPosts: (actor: string | undefined, params: ProductFilters) => ['sentiments', 'platform-posts', actor, platformPostParams(params)] as const,
  productEvidence: (actor: string | undefined, ref: string | undefined) => ['sentiments', 'product-evidence', actor, ref] as const,
  feed: (search: Record<string, unknown>) => listKey('sentiments', toFeedQuery(search)),
  analyses: (search: Record<string, unknown>) => listKey('sentiments/analyses', toAnalysisQuery(search)),
}
