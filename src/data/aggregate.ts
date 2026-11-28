/**
 * 跨产品聚合：达人视角、公司视角，以及「变化」相关的派生指标。
 *
 * 口径约束（与业务蓝本一致）：
 * - 达人指标只聚合已有采集的基金，不能把示例同业档案当作达人观察数据。
 * - 所有数字都从 fundRows 的行数据现场算，不接受写死的结果值。
 * - 待确认操作不计入任何金额、人数与集中度，只单独计数。
 */

import {
  END_DATE,
  creators,
  fundRows,
  hasObservedCreatorData,
  shiftRange,
  tradingDays,
  type Creator,
  type Operation,
} from './market'
import { CHANNELS, BOARDS, boardSnapshot, placements, universe, type Channel, type UniverseFund } from './industry'
import { KOL_REAL_CODE, kolHoldingDate } from './kol-real'
import { HOUSE_HOLDING_DATE } from './house'

/** 本司产品（不含同业） */
export const ourUniverse: UniverseFund[] = universe.filter(item => item.isUs)

/**
 * 达人视角的观察面：本司产品 + 已接入的真采基金。
 * 达人是公开晒实盘的个体，他们买同业的产品同样是我们采集到的观察值，
 * 所以达人页不能只看本司产品，否则真采样本的 131 位达人会凭空消失。
 */
export const observedUniverse: UniverseFund[] = universe.filter(item => hasObservedCreatorData(item.fund.shareCode))

export const ourFundCodes = new Set(ourUniverse.map(item => item.fund.code))

/** 每个交易日的买卖金额与人头 */
export type DayFlow = { buy: number; sell: number; buyers: number; sellers: number }

export function dailyFlows(operations: Operation[], days: number): Map<string, DayFlow> {
  const from = shiftRange(days).from
  const buckets = new Map<string, { buy: number; sell: number; buyers: Set<string>; sellers: Set<string> }>()
  for (const op of operations) {
    if (op.pending || op.day < from) continue
    const bucket = buckets.get(op.day) ?? { buy: 0, sell: 0, buyers: new Set<string>(), sellers: new Set<string>() }
    if (op.direction === 'buy') {
      bucket.buy += op.amount
      bucket.buyers.add(op.creatorId)
    } else {
      bucket.sell += op.amount
      bucket.sellers.add(op.creatorId)
    }
    buckets.set(op.day, bucket)
  }
  const flows = new Map<string, DayFlow>()
  for (const [day, bucket] of buckets) {
    flows.set(day, { buy: bucket.buy, sell: bucket.sell, buyers: bucket.buyers.size, sellers: bucket.sellers.size })
  }
  return flows
}

export type FlowStreak = {
  /** 连续方向：申购 / 赎回 / 当天没有净额 */
  direction: 'buy' | 'sell' | 'flat'
  /** 连续多少个交易日 */
  days: number
  /** 最近一次方向翻转发生在哪一天（今天是新方向的第一天时为 null） */
  lastFlip: string | null
  todayNet: number
}

/** 连续净申购/净赎回：按交易日往前数，某天净额为 0 就断开 */
export function flowStreak(operations: Operation[], span = 30): FlowStreak {
  const flows = dailyFlows(operations, span + 10)
  const recent = tradingDays.slice(-span)
  const netOf = (day: string) => {
    const flow = flows.get(day)
    return flow ? flow.buy - flow.sell : 0
  }
  const signOf = (value: number) => (value > 0 ? 1 : value < 0 ? -1 : 0)
  const todayNet = netOf(recent[recent.length - 1])
  const direction = signOf(todayNet)
  if (direction === 0) return { direction: 'flat', days: 0, lastFlip: null, todayNet }

  let index = recent.length - 1
  let days = 0
  while (index >= 0 && signOf(netOf(recent[index])) === direction) {
    days += 1
    index -= 1
  }
  return {
    direction: direction > 0 ? 'buy' : 'sell',
    days,
    lastFlip: index >= 0 ? recent[index] : null,
    todayNet,
  }
}

export type Concentration = {
  /** 区间内已确认申购总额 */
  total: number
  people: number
  /** 金额最高 3 人占比 */
  top3Share: number
  /** 贡献 80% 金额需要多少人 */
  contributors80: number
}

/** 买卖是集中在少数人还是很多人都在买 */
export function concentration(operations: Operation[], days = 30): Concentration {
  const from = shiftRange(days).from
  const byCreator = new Map<string, number>()
  let total = 0
  for (const op of operations) {
    if (op.pending || op.direction !== 'buy' || op.day < from) continue
    byCreator.set(op.creatorId, (byCreator.get(op.creatorId) ?? 0) + op.amount)
    total += op.amount
  }
  const amounts = [...byCreator.values()].sort((a, b) => b - a)
  const top3 = amounts.slice(0, 3).reduce((sum, value) => sum + value, 0)
  let acc = 0
  let contributors = 0
  for (const value of amounts) {
    acc += value
    contributors += 1
    if (acc >= total * 0.8) break
  }
  return {
    total,
    people: byCreator.size,
    top3Share: total > 0 ? top3 / total : 0,
    contributors80: contributors,
  }
}

export type VersusAverage = {
  today: number
  /** 近 N 个交易日（不含今天）的日均成交额 */
  average: number
  /** 今天的倍数；样本不足 10 天时为 null */
  ratio: number | null
}

/** 今天相对常态：只看金额，人多钱少和钱多人少是两件事 */
export function versusAverage(operations: Operation[], days = 30): VersusAverage {
  const flows = dailyFlows(operations, days)
  const recent = tradingDays.slice(-days)
  const today = recent[recent.length - 1]
  const todayAmount = flows.get(today)?.buy ?? 0
  let sum = 0
  let count = 0
  for (const day of recent.slice(0, -1)) {
    sum += flows.get(day)?.buy ?? 0
    count += 1
  }
  const average = count > 0 ? sum / count : 0
  return { today: todayAmount, average, ratio: count >= 10 && average > 0 ? todayAmount / average : null }
}

/** 单个达人在所选基金范围内的活动 */
export type CreatorStats = {
  creator: Creator
  profileMissing?: boolean
  /** 持仓市值合计（观察日快照） */
  holdingValue: number
  /** 有持仓的基金数 */
  holdingFunds: number
  buy30: number
  buy30Count: number
  sell30: number
  sell30Count: number
  net30: number
  /** 待确认笔数（不计入金额与人头） */
  pending: number
  lastOp: string | null
  posts: number
  perFund: Array<{ code: string; name: string; shareCode: string; value: number }>
}

const creatorById = new Map(creators.map(item => [item.id, item]))

/** 达人视角：谁在持续买、谁在减、谁只是躺着 */
export function allCreatorStats(days = 30, scope?: { owner?: string; day?: string }): CreatorStats[] {
  const from = scope?.day ?? shiftRange(days).from
  const byCreator = new Map<string, CreatorStats>()

  const ensure = (id: string): CreatorStats => {
    const existing = byCreator.get(id)
    if (existing) return existing
    const creator = creatorById.get(id)
    const created: CreatorStats = {
      creator: creator ?? { id, name: id, handle: '', platform: '', label: '', fans: 0, monthReturn: 0, source: 'kol' },
      profileMissing: !creator,
      holdingValue: 0,
      holdingFunds: 0,
      buy30: 0,
      buy30Count: 0,
      sell30: 0,
      sell30Count: 0,
      net30: 0,
      pending: 0,
      lastOp: null,
      posts: 0,
      perFund: [],
    }
    byCreator.set(id, created)
    return created
  }

  for (const item of observedUniverse) {
    if (scope?.owner && item.owner !== scope.owner) continue
    const rows = fundRows(item.fund)
    for (const holding of rows.holdings) {
      const stat = ensure(holding.creatorId)
      stat.holdingValue += holding.amount
      stat.holdingFunds += 1
      stat.perFund.push({ code: item.fund.code, name: item.fund.name, shareCode: item.fund.shareCode, value: holding.amount })
    }
    for (const op of rows.operations) {
      const stat = ensure(op.creatorId)
      if (op.pending) {
        stat.pending += 1
        continue
      }
      if (op.day >= from && (!scope?.day || op.day === scope.day)) {
        if (op.direction === 'buy') {
          stat.buy30 += op.amount
          stat.buy30Count += 1
        } else {
          stat.sell30 += op.amount
          stat.sell30Count += 1
        }
      }
      if (!stat.lastOp || op.day > stat.lastOp) stat.lastOp = op.day
    }
    for (const post of rows.posts) {
      const stat = ensure(post.creatorId)
      stat.posts += 1
    }
  }

  for (const stat of byCreator.values()) {
    stat.net30 = stat.buy30 - stat.sell30
    stat.perFund.sort((a, b) => b.value - a.value)
  }

  return [...byCreator.values()]
}

/** 公司视角：旗下产品、在榜情况、达人覆盖 */
export type CompanyProfile = {
  owner: string
  isUs: boolean
  funds: UniverseFund[]
  aumTotal: number
  /** 在多少个「渠道 × 榜单」的组合里出现 */
  boardHits: number
  creatorCount: number
  holdingValue: number
  topCreators: Array<{ creator: Creator; value: number }>
  /** 该公司出现在哪些展位上 */
  placements: Array<{ channel: Channel; slot: string; title: string; position: number; code: string }>
}

export function companyProfile(owner: string): CompanyProfile | undefined {
  const funds = universe.filter(item => item.owner === owner)
  if (funds.length === 0) return undefined
  const codes = new Set(funds.map(item => item.fund.code))
  const isUs = funds.some(item => item.isUs)

  let boardHits = 0
  const placementRows: CompanyProfile['placements'] = []
  for (const channel of CHANNELS) {
    for (const board of BOARDS) {
      const snapshot = boardSnapshot(channel, board)
      if (snapshot.rows.some(row => codes.has(row.code))) boardHits += 1
    }
    for (const slot of placements(channel)) {
      if (slot.products.some(code => codes.has(code))) {
        const hit = [...codes].find(code => slot.products.includes(code))
        placementRows.push({
          channel,
          slot: slot.slot,
          title: slot.title,
          position: hit ? slot.products.indexOf(hit) + 1 : 1,
          code: hit ?? [...codes][0] ?? '',
        })
      }
    }
  }

  const topCreators: Array<{ creator: Creator; value: number }> = []
  let creatorCount = 0
  let holdingValue = 0
  const holdingsByCreator = new Map<string, number>()
  for (const item of funds) {
    if (!hasObservedCreatorData(item.fund.shareCode)) continue
    for (const holding of fundRows(item.fund).holdings) {
      holdingsByCreator.set(holding.creatorId, (holdingsByCreator.get(holding.creatorId) ?? 0) + holding.amount)
    }
  }
  creatorCount = holdingsByCreator.size
  holdingValue = [...holdingsByCreator.values()].reduce((sum, amount) => sum + amount, 0)
  for (const [id, value] of [...holdingsByCreator].sort((a, b) => b[1] - a[1]).slice(0, 5)) {
    const creator = creators.find(item => item.id === id)
    if (creator) topCreators.push({ creator, value })
  }

  return {
    owner,
    isUs,
    funds,
    aumTotal: funds.reduce((sum, item) => sum + item.fund.aum, 0),
    boardHits,
    creatorCount,
    holdingValue,
    topCreators,
    placements: placementRows,
  }
}

/** 同赛道的可比公司：按「旗下有没有同赛道产品」粗分，不做规模排名 */
export function comparableCompanies(theme: string): string[] {
  return [...new Set(universe.filter(item => item.fund.theme === theme).map(item => item.owner))].filter(
    owner => owner !== undefined,
  )
}

/** 数据覆盖度：这一页的数字来自哪个渠道、几次采集、最新到哪天 */
export type Coverage = {
  channel: string
  /** 采集批次数；示例数据为 0 */
  batches: number
  latest: string
  /** 是否为示例数据 */
  example: boolean
  note?: string
}

/** lktc_kol_holding 中 share_code=017811 的采集日数（库内实测 13 天） */
const REAL_SNAPSHOT_BATCHES = 13

export function fundCoverage(code?: string): Coverage {
  if (code === KOL_REAL_CODE) {
    return {
      channel: '蚂蚁财富 · 达人实盘',
      batches: REAL_SNAPSHOT_BATCHES,
      latest: kolHoldingDate,
      example: false,
      note: '持仓为观察日快照，操作来自达人交易记录',
    }
  }
  if (code && hasObservedCreatorData(code)) {
    return {
      channel: '渠道采集数据',
      batches: 0,
      latest: code === '008987' ? HOUSE_HOLDING_DATE : END_DATE,
      example: false,
      note: '持仓为观察日快照，操作来自达人交易记录',
    }
  }
  return {
    channel: '示例数据',
    batches: 0,
    latest: END_DATE,
    example: true,
    note: '未接入该基金的达人采集',
  }
}

/** 全市场观察到的今日行为：概览右栏「达人整体动向」用它当尺子 */
export type MarketPulse = {
  creators: number
  buyCount: number
  sellCount: number
  net: number
}

export function marketPulse(day = END_DATE): MarketPulse {
  const people = new Set<string>()
  let buyCount = 0
  let sellCount = 0
  let net = 0
  for (const item of observedUniverse) {
    for (const op of fundRows(item.fund).operations) {
      if (op.pending || op.day !== day) continue
      people.add(op.creatorId)
      if (op.direction === 'buy') {
        buyCount += 1
        net += op.amount
      } else {
        sellCount += 1
        net -= op.amount
      }
    }
  }
  return { creators: people.size, buyCount, sellCount, net }
}

/**
 * 今日加仓人数相对近 30 日日均的倍数。
 * 人数多说明「很多达人都在买」，金额大只说明「少数人买得多」，两者不能混着讲。
 */
export type FundConsensus = {
  code: string
  name: string
  owner: string
  isUs: boolean
  todayBuyers: number
  avg30: number | null
  ratio: number | null
}

export function fundConsensus(days = 30, day = END_DATE): FundConsensus[] {
  const window = tradingDays.slice(-days)
  const rows: FundConsensus[] = []
  for (const item of observedUniverse) {
    const confirmed = fundRows(item.fund).operations.filter(op => !op.pending && op.direction === 'buy')
    const todayBuyers = new Set(confirmed.filter(op => op.day === day).map(op => op.creatorId)).size
    if (todayBuyers === 0) continue
    const perDay = new Map<string, Set<string>>()
    for (const op of confirmed) {
      if (!window.includes(op.day)) continue
      const set = perDay.get(op.day) ?? new Set<string>()
      set.add(op.creatorId)
      perDay.set(op.day, set)
    }
    // 只对有达人在买的日子取平均，避免把「没人买的日子」算进分母把倍数抬虚
    const counts = [...perDay.values()].map(set => set.size)
    const avg30 = counts.length >= 10 ? counts.reduce((sum, n) => sum + n, 0) / counts.length : null
    rows.push({
      code: item.fund.code,
      name: item.fund.name,
      owner: item.owner,
      isUs: item.isUs,
      todayBuyers,
      avg30,
      ratio: avg30 && avg30 > 0 ? todayBuyers / avg30 : null,
    })
  }
  return rows.sort((a, b) => b.todayBuyers - a.todayBuyers)
}
