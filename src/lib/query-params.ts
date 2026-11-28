/**
 * 机构端 PC · 统一查询词表与筛选行为。
 *
 * URL 短名保留（不破坏已分享的链接），对外接口统一用这里的规范名；
 * 映射只在各 *Api.ts 的 adapter 做一次，页面永远不拼后端参数。
 * UI 状态（view / tab / period）不列进 fields，天然不会被发给后端。
 */
export const Q = {
  q: 'q',
  kind: 'kind',
  type: 'type',
  scope: 'scope',
  status: 'status',
  level: 'level',
  platform: 'platform',
  codes: 'codes',
  tags: 'tags',
  span: 'span',
  from: 'from',
  through: 'through',
  sort: 'sort',
  order: 'order',
  pageNum: 'pageNum',
  pageSize: 'pageSize',
  // 同业 / 渠道 / 舆情域新增：仍只列后端真实消费的参数
  dir: 'dir',
  owner: 'owner',
  category: 'category',
  company: 'company',
  channel: 'channel',
  board: 'board',
  date: 'date',
  fund: 'fund',
  sentiment: 'sentiment',
  fundCode: 'fundCode',
  limit: 'limit',
  cursor: 'cursor',
} as const

export type SortOrder = 'asc' | 'desc'
export type ApiValue = string | number | boolean | undefined
export type ApiQuery = Record<string, ApiValue>
export type FieldSpec = string | { name: string; encode?: (value: unknown) => ApiValue }
export type QuerySpec = {
  /** URL 参数名 → 后端参数名（或自定义编码器）；白名单之外一律不发 */
  fields: Record<string, FieldSpec>
  /** 后端参数名 → 默认值；等于默认值的不进 query，URL 保持干净 */
  defaults?: Record<string, ApiValue>
}

export const SPANS = [7, 30, 90] as const
export const DEFAULT_SPAN = 30
export const DEFAULT_PAGE_SIZE = 20
/** 文本筛选防抖；单选筛选点即查，不走这个值 */
export const SEARCH_DEBOUNCE_MS = 300

/** 多值集合统一逗号编码，不用重复参数 codes=a&codes=b */
export function encodeList(values: readonly unknown[] | undefined): string | undefined {
  if (!values || values.length === 0) return undefined
  const list = values
    .filter(value => value !== null && value !== undefined && value !== '')
    .map(String)
  return list.length ? list.join(',') : undefined
}

function normalize(value: unknown): ApiValue {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) return encodeList(value)
  return undefined
}

/** 路由 search → 后端 query：改名、剔除 UI 状态 / 空值 / 默认值。 */
export function toApiQuery(search: Record<string, unknown>, spec: QuerySpec): ApiQuery {
  const out: ApiQuery = {}
  for (const [urlName, field] of Object.entries(spec.fields)) {
    const name = typeof field === 'string' ? field : field.name
    const raw = search[urlName]
    const value = typeof field !== 'string' && field.encode ? field.encode(raw) : normalize(raw)
    if (value === undefined || value === null || value === '') continue
    // URL 里的值都是字符串，默认值可能是 number / boolean，统一转成字符串再比
    const fallback = spec.defaults?.[name]
    if (fallback !== undefined && String(fallback) === String(value)) continue
    out[name] = value
  }
  return out
}

/** queryKey 必须含全部筛选参数，否则切换筛选会命中上一次的数据。 */
export function listKey(domain: string, query: ApiQuery) {
  return [domain, 'list', query] as const
}
