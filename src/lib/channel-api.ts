/**
 * 机构端 PC · 渠道榜单资源（RESTful）。
 *
 * GET /portal/pc/channels/boards、/channels/analyses。
 * 数据来自采集表 lktc_channel_rank_snapshot；connected=false 表示尚未采集。
 */
import { queryOptions } from '@tanstack/react-query'
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import { Q, listKey, toApiQuery, type ApiQuery, type FieldSpec } from '@/lib/query-params'

const BASE = '/portal/pc'

export type BoardRow = {
  channel: string | null
  boardCode: string | null
  boardName: string | null
  rankNo: number
  prevRank: number | null
  delta: 'new' | 'up' | 'down' | 'dropped' | 'flat' | 'unknown'
  fundCode: string | null
  fundName: string | null
  isUs: boolean
  owner: string | null
}

type ListedFund = {
  code: string
  name: string
  owner: string | null
  isUs: boolean
  boards: Set<string>
  best: number
  bestBoard: string
  bestBoardName: string
}

/** 按份额合并同一期快照，保留最佳名次对应的榜单用于下钻。 */
export function listedFunds(rows: readonly BoardRow[]) {
  const grouped = new Map<string, ListedFund>()
  for (const row of rows) {
    if (!row.fundCode || !row.boardCode || row.rankNo <= 0) continue
    const fund = grouped.get(row.fundCode) ?? {
      code: row.fundCode, name: row.fundName || row.fundCode, owner: row.owner, isUs: row.isUs,
      boards: new Set<string>(), best: row.rankNo, bestBoard: row.boardCode, bestBoardName: row.boardName || row.boardCode,
    }
    fund.boards.add(row.boardCode)
    if (row.rankNo < fund.best) {
      fund.best = row.rankNo
      fund.bestBoard = row.boardCode
      fund.bestBoardName = row.boardName || row.boardCode
    }
    grouped.set(fund.code, fund)
  }
  return grouped
}

export type Boards = {
  statDate: string | null
  previousDate: string | null
  channel: string | null
  board: string | null
  connected: boolean
  note: string | null
  availableDates: string[]
  rows: BoardRow[]
  dropped: BoardRow[]
}

type HistoryParams = { channel: string; board: string; through: string; span: number; fund?: string }
type BoardHistory = {
  dates: string[]
  funds: { code: string; name: string; ranks: Record<string, number> }[]
}
export type Shelf = {
  channel: string; pageCode: string; pageName: string | null; blockName: string | null
  slotType: string; slotNo: number; fundCode: string | null; fundName: string | null; date: string
}

export type AnalysisCell = {
  board: string | null
  boardCode: string | null
  total: number
  our: number
  bestRank: number | null
  observed: number
  ourNew: number | null
  ourDropped: number | null
  top20New: number | null
  top20Dropped: number | null
}
export type ChannelMatrix = { channel: string | null; cells: AnalysisCell[] }
export type Analyses = {
  statDate: string | null
  previousDate: string | null
  connected: boolean
  note: string | null
  availableDates: string[]
  matrix: ChannelMatrix[]
  ourFunds: number
  peerFunds: number
}

const boardsFields: Record<string, FieldSpec> = {
  channel: Q.channel,
  board: Q.board,
  date: Q.date,
  fund: Q.fund,
}
const analysesFields: Record<string, FieldSpec> = { date: Q.date }

export function toBoardsQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: boardsFields })
}

export function toAnalysesQuery(search: Record<string, unknown>): ApiQuery {
  return toApiQuery(search, { fields: analysesFields })
}

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

export const channelApi = {
  boards: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Boards>('/channels/boards', { base: BASE, params: toBoardsQuery(search), ...auth(signal) }),

  analyses: (search: Record<string, unknown>, signal?: AbortSignal) =>
    pcRequest<Analyses>('/channels/analyses', { base: BASE, params: toAnalysesQuery(search), ...auth(signal) }),
}

export const channelKeys = {
  boards: (search: Record<string, unknown>) => listKey('channels/boards', toBoardsQuery(search)),
  analyses: (search: Record<string, unknown>) => listKey('channels/analyses', toAnalysesQuery(search)),
}

export type DynamicSnapshotRow = {
  rankNo: number | null
  fundCode: string | null
  fundName: string | null
  period: string
  sourceRowId: string | null
  capturedAt: string | null
}

export type DynamicItem = {
  id: string
  kind: 'board' | 'shelf'
  statDate: string
  previousDate: string | null
  fundCode: string | null
  fundName: string | null
  isUs: boolean
  owner: string | null
  channel: string
  boardCode: string | null
  boardName: string | null
  location: string
  changeType: string
  changeSummary: string
  prevRank: number | null
  currRank: number | null
  prevValue: string
  currValue: string
  snapshotRows: DynamicSnapshotRow[]
}

export type BoardCoverage = {
  channel: string
  boardCode: string
  boardName: string | null
  statDate: string | null
  previousDate: string | null
  completeness: 'full' | 'partial' | 'missing' | 'observed' | 'stale'
}

export type Dynamics = {
  connected: boolean
  fromDate: string
  throughDate: string
  note: string | null
  events: DynamicItem[]
  coverageIssues: DynamicItem[]
  channels: Record<string, string>
  boardCoverage: BoardCoverage[]
}

export const channelQueries = {
  dynamics: (params: { span?: number; scope?: 'ours' | 'peers' | 'all'; channel?: string; fund?: string; limit?: number } = {}) =>
    queryOptions({
      queryKey: ['channels', 'dynamics', session.get()?.account.id, session.get()?.account.customerId, params] as const,
      queryFn: ({ signal }) => pcRequest<Dynamics>('/channels/dynamics', { base: BASE, params, ...auth(signal) }),
    }),
  shelves: (params: { channel?: string; date?: string; fund?: string }) => queryOptions({
    queryKey: ['channels', 'shelves', params],
    queryFn: ({ signal }) => pcRequest<Shelf[]>('/channels/shelves', { base: BASE, params, ...auth(signal) }),
  }),
  history: (params: HistoryParams) => queryOptions({
    queryKey: ['channels', 'board-history', params] as const,
    queryFn: ({ signal }) => pcRequest<BoardHistory>('/channels/boards/history', { base: BASE, params, ...auth(signal) }),
  }),
  boards: (search: Record<string, unknown> = {}) => queryOptions({
    queryKey: channelKeys.boards(search),
    queryFn: ({ signal }) => channelApi.boards(search, signal),
  }),
  analyses: (search: Record<string, unknown>) => queryOptions({
    queryKey: channelKeys.analyses(search),
    queryFn: ({ signal }) => channelApi.analyses(search, signal),
  }),
}
