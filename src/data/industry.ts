/**
 * 本司与同业的统一口径：一只基金只有一种描述，页面只按 code 取。
 * 本司（channel）= 现有渠道示例数据；real = 真采样本；peer = 同业竞品（示例）。
 */
import { END_DATE, funds, mulberry32, type Fund } from '@/data/market'
import { KOL_REAL_CODE, KOL_REAL_META, kolNav } from '@/data/kol-real'
import { HOUSE_CODES, HOUSE_COMPANY, houseNavOf } from './house'
import { realFunds } from '@/data/real-funds'

export type FundSource = 'channel' | 'real' | 'peer'

export type UniverseFund = {
  fund: Fund
  owner: string
  /** 是否本司产品 */
  isUs: boolean
  source: FundSource
  trackIndex: string
  return1y: number | null
  rankNo: number | null
  rankCount: number | null
  /** 相对本司产品为什么可比 */
  basis: '同指数' | '同赛道' | '跨赛道'
}

const US_INDEX: Record<string, string> = {
  '012345': '中证半导体指数',
  '023456': '中证A500',
  '013579': '恒生科技',
  '004253': '上海金',
  '008114': '中证红利低波',
  '006788': '中债综合财富(1-3年)',
  '010377': '恒生高股息',
  '013275': '中证煤炭',
  '024729': '中证先进制造',
  '017811': '中证人工智能主题',
}

// 机构端登录的就是这家公司；原型里用示例名称，接入后换成 lktc_fund_master.company_name
const OUR_COMPANY = HOUSE_COMPANY

/** 同业竞品：只用于对照，字段口径与本司一致 */
const PEERS: {
  code: string
  name: string
  company: string
  category: string
  theme: string
  trackIndex: string
  aum: number
  vol: number
}[] = [
  { code: '014528', name: '华泰柏瑞中证全指半导体 ETF 联接A', company: '华泰柏瑞基金', category: '指数型', theme: '半导体', trackIndex: '中证全指半导体', aum: 32.4e8, vol: 0.027 },
  { code: '008281', name: '国泰 CES 半导体芯片 ETF 联接A', company: '国泰基金', category: '指数型', theme: '半导体', trackIndex: '国证半导体芯片', aum: 41.2e8, vol: 0.029 },
  { code: '022058', name: '易方达中证 A500 ETF 联接A', company: '易方达基金', category: '指数型', theme: '宽基', trackIndex: '中证A500', aum: 96.8e8, vol: 0.015 },
  { code: '022311', name: '广发中证 A500 指数A', company: '广发基金', category: '指数型', theme: '宽基', trackIndex: '中证A500', aum: 47.5e8, vol: 0.016 },
  { code: '013402', name: '华夏恒生科技 ETF 联接A', company: '华夏基金', category: 'QDII', theme: '港股科技', trackIndex: '恒生科技', aum: 88.1e8, vol: 0.03 },
  { code: '000216', name: '华安黄金 ETF 联接A', company: '华安基金', category: '商品型', theme: '黄金', trackIndex: '上海金', aum: 121.6e8, vol: 0.01 },
  { code: '007751', name: '大成中证红利低波指数A', company: '大成基金', category: '指数型', theme: '红利', trackIndex: '中证红利低波', aum: 26.3e8, vol: 0.012 },
  { code: '161725', name: '招商中证白酒指数A', company: '招商基金', category: '指数型', theme: '消费', trackIndex: '中证白酒', aum: 58.9e8, vol: 0.021 },
  { code: '013223', name: '工银瑞信中证煤炭指数A', company: '工银瑞信基金', category: '指数型', theme: '煤炭', trackIndex: '中证煤炭', aum: 18.4e8, vol: 0.023 },
  { code: '004812', name: '中欧先进制造股票A', company: '中欧基金', category: '混合型', theme: '先进制造', trackIndex: '中证先进制造', aum: 22.7e8, vol: 0.022 },
  { code: '012301', name: '南方中证创新药产业 ETF 联接A', company: '南方基金', category: '指数型', theme: '创新药', trackIndex: '中证创新药', aum: 15.9e8, vol: 0.024 },
  { code: '020123', name: '天弘港股通高股息A', company: '天弘基金', category: '指数型', theme: '高股息', trackIndex: '恒生高股息', aum: 9.7e8, vol: 0.014 },
]

function metric(seed: number, category: string) {
  const rand = mulberry32(seed)
  // 债券型基金一年 +26% 这种数字一出现就没人信，按类别收窄区间
  const band = category.includes('债券')
    ? { min: -3, span: 9 }
    : category.includes('指数')
      ? { min: -18, span: 46 }
      : { min: -20, span: 44 }
  const return1y = Number((rand() * band.span + band.min).toFixed(2))
  const rankCount = 1200 + Math.floor(rand() * 2600)
  const rankNo = Math.max(1, Math.round(rankCount * (0.05 + rand() * 0.9)))
  return { return1y, rankNo, rankCount }
}

/** A/C 同一只基金只占一行：有 A 类用 A 类，没有 A 类（如真采的 C 类）保留自身 */
const primaryShares = (() => {
  const map = new Map<string, (typeof funds)[number]>()
  for (const item of funds) {
    const current = map.get(item.code)
    if (!current || (current.share !== 'A' && item.share === 'A')) map.set(item.code, item)
  }
  return [...map.values()]
})()

/** 真采基金的真实归属来自库：lktc_fund_master.company_name / lktc_kol 采集的基金主体 */
export const REAL_OWNER: Record<string, string> = {
  [KOL_REAL_CODE]: KOL_REAL_META.company,
  ...Object.fromEntries(Object.values(realFunds).map(real => [real.code, real.company])),
}

/** 真采净值只有一年窗口：近 1 年收益用首末点算，没有真排名就留空 */
const kolReturn1y = Number((((kolNav[kolNav.length - 1]!.nav / kolNav[0]!.nav) - 1) * 100).toFixed(2))

/** 本司产品＝广发基金在库里被达人操作/持有过的那几只（净值只覆盖 008987，其余收益与排名留空） */
const ourFunds: UniverseFund[] = primaryShares
  .filter(item => HOUSE_CODES.has(item.shareCode))
  .map(item => {
    const nav = houseNavOf(item.shareCode)
    const return1y = nav.length > 1 ? Number(((nav[nav.length - 1]!.nav / nav[0]!.nav - 1) * 100).toFixed(2)) : null
    return {
      fund: item,
      owner: OUR_COMPANY,
      isUs: true,
      source: 'channel' as FundSource,
      trackIndex: US_INDEX[item.shareCode] ?? item.theme,
      return1y,
      rankNo: null,
      rankCount: null,
      basis: '同赛道' as const,
    }
  })

/** 真采样本：档案来自库表，净值曲线只覆盖 1 年 */
const realUniverse: UniverseFund[] = Object.values(realFunds).map(real => {
  const [category, theme] = real.type.split('-')
  const fund: Fund = {
    code: real.code,
    name: real.name,
    share: real.code === '013275' ? 'C' : 'A',
    shareCode: real.code,
    category: category ?? real.type,
    theme: theme ?? real.type,
    aum: real.aumYuan,
    inception: real.established,
    manager: real.managers,
    vol: 0.022,
    drift: 0.0004,
  }
  const oneYear = real.ranks.find(row => row.key === 'lastYear')
  return {
    fund,
    owner: real.company,
    isUs: false,
    source: 'real' as FundSource,
    trackIndex: US_INDEX[real.code] ?? theme ?? real.type,
    return1y: oneYear?.returnPct ?? null,
    rankNo: oneYear?.rankNo ?? null,
    rankCount: oneYear?.rankCount ?? null,
    basis: '同指数' as const,
  }
})

/** 017811 的档案与骨架来自 kol-real（真采），收益按净值首末算，同类排名未采集 */
const kolRealFund: Fund = {
  code: KOL_REAL_CODE,
  name: KOL_REAL_META.name,
  share: 'C',
  shareCode: KOL_REAL_CODE,
  category: '混合型',
  theme: KOL_REAL_META.theme,
  aum: KOL_REAL_META.aum,
  inception: KOL_REAL_META.inception,
  manager: KOL_REAL_META.manager,
  vol: 0.03,
  drift: 0.0005,
}

const kolUniverse: UniverseFund[] = [
  {
    fund: kolRealFund,
    owner: KOL_REAL_META.company,
    isUs: false,
    source: 'real' as FundSource,
    trackIndex: US_INDEX[KOL_REAL_CODE] ?? KOL_REAL_META.theme,
    return1y: kolReturn1y,
    rankNo: null,
    rankCount: null,
    basis: '同赛道' as const,
  },
]

const peerUniverse: UniverseFund[] = PEERS.map(peer => {
  const m = metric(Number(peer.code), peer.category)
  const sameIndex = Object.values(US_INDEX).includes(peer.trackIndex)
  const sameTheme = ourFunds.some(item => item.fund.theme === peer.theme)
  return {
    fund: {
      code: peer.code,
      name: peer.name,
      share: 'A',
      shareCode: peer.code,
      category: peer.category,
      theme: peer.theme,
      aum: peer.aum,
      inception: '2020-06-18',
      manager: '—',
      vol: peer.vol,
      drift: 0.0004,
    },
    owner: peer.company,
    isUs: peer.company === OUR_COMPANY,
    source: 'peer' as FundSource,
    trackIndex: peer.trackIndex,
    return1y: m.return1y,
    rankNo: m.rankNo,
    rankCount: m.rankCount,
    basis: sameIndex ? '同指数' : sameTheme ? '同赛道' : '跨赛道',
  }
})

export const universe: UniverseFund[] = [...ourFunds, ...realUniverse, ...kolUniverse, ...peerUniverse]

/** 同业视角：真采样本与竞品并列，本司产品不在此列表里 */
export const peers = universe.filter(item => !item.isUs)

export function resolveFund(code?: string): UniverseFund | undefined {
  return universe.find(item => item.fund.code === code)
}

export const companies = [...new Set(universe.map(item => item.owner))]

/** 渠道榜单一屏 10 名，本司与同业混排 */
export const CHANNELS = ['蚂蚁财富', '天天基金', '腾讯理财通', '京东金融', '招商银行'] as const
export const BOARDS = ['热搜榜', '加仓榜', '减仓榜', '持有榜'] as const
export type Channel = (typeof CHANNELS)[number]
export type Board = (typeof BOARDS)[number]

export type BoardRow = {
  rank: number
  code: string
  name: string
  owner: string
  isUs: boolean
  prevRank: number | null
  delta: 'new' | 'up' | 'down' | 'flat'
}

export type DroppedRow = { code: string; name: string; owner: string; isUs: boolean; prevRank: number }

function hash(text: string, salt = 7) {
  return text.split('').reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1000003, salt)
}

/** 基准序：同一渠道同一榜单固定，不随日期变 */
function baseOrder(channel: Channel, board: Board) {
  const rand = mulberry32(hash(`${channel}|${board}`))
  const pool = [...universe]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
  }
  return pool
}

/** 漂移波：慢波让一只基金花几天到几周升上来或掉下去，快波只制造相邻位次的抖动 */
const DRIFT_WAVES: [amplitude: number, speed: number][] = [
  [8, 0.15],
  [1.2, 0.4],
  [0.6, 0.9],
]

/**
 * 榜单顺序：基准序固定，每只基金叠一条按天漂移的位移。
 * 相邻位次常换、前十每两三天进出一只，逐日对比才是可解释的变化。
 */
function boardOrder(channel: Channel, board: Board, dayOffset: number) {
  return baseOrder(channel, board)
    .map((item, index) => {
      const phase = (hash(item.fund.code, 3) % 628) / 100
      const drift = DRIFT_WAVES.reduce(
        (sum, [amplitude, speed], k) =>
          sum + amplitude * Math.sin(dayOffset * speed + phase * (1 + k * 0.6)),
        0,
      )
      return { code: item.fund.code, score: index + drift }
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, 10)
    .map(row => row.code)
}

/** 当日榜单 + 与昨日的位次变化 */
export function boardSnapshot(channel: Channel, board: Board, dayOffset = 0) {
  const today = boardOrder(channel, board, dayOffset)
  const yesterday = boardOrder(channel, board, dayOffset + 1)
  const rows: BoardRow[] = today.map((code, index) => {
    const item = resolveFund(code)!
    const prev = yesterday.indexOf(code)
    const prevRank = prev < 0 ? null : prev + 1
    const rank = index + 1
    const delta: BoardRow['delta'] =
      prevRank === null ? 'new' : prevRank === rank ? 'flat' : rank < prevRank ? 'up' : 'down'
    return {
      rank,
      code,
      name: item.fund.name,
      owner: item.owner,
      isUs: item.isUs,
      prevRank,
      delta,
    }
  })
  const dropped: DroppedRow[] = yesterday
    .map((code, index) => ({ code, index }))
    .filter(entry => !today.includes(entry.code))
    .map(entry => {
      const item = resolveFund(entry.code)!
      return {
        code: entry.code,
        name: item.fund.name,
        owner: item.owner,
        isUs: item.isUs,
        prevRank: entry.index + 1,
      }
    })
  return { date: dayOfOffset(dayOffset), previousDate: dayOfOffset(dayOffset + 1), rows, dropped }
}

export type Placement = {
  id: string
  slot: string
  title: string
  products: string[]
  landing: string | null
  previousTitle: string | null
  observedDate: string
}

/** 示例展位的每日快照，每个展位按自己的频率更换基金。 */
export function placements(channel: Channel, dayOffset = 0): Placement[] {
  const seed = channel.split('').reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1000003, 11)
  const slots = ['首页焦点图', '理财频道首屏', '基金频道列表第 1 位', '搜索词直达卡', '加仓榜页尾']
  return slots.map((slot, index) => {
    const contentAt = (offset: number) => {
      // 每个展位按自己的频率换版，且同一渠道内错开，避免同一天所有展位一起换
      const edition = Math.floor((offset + (hash(channel, index) % 5) + index) / (2 + index % 3))
      const rand = mulberry32(seed + index * 101 + edition * 1009)
      const main = universe[Math.floor(rand() * universe.length)]!
      const others = universe.filter(item => item.fund.code !== main.fund.code)
      const second = others[Math.floor(rand() * others.length)]!
      return {
        title: `${main.fund.theme}专题 · ${main.fund.name}`,
        products: [main.fund.code, second.fund.code],
      }
    }
    const current = contentAt(dayOffset)
    const previous = contentAt(dayOffset + 1)
    return {
      id: `${channel}-${index}`,
      slot,
      ...current,
      landing: null,
      previousTitle: current.title === previous.title ? null : previous.title,
      observedDate: dayOfOffset(dayOffset),
    }
  })
}

export type FundPosition = {
  channel: Channel
  board: Board
  rank: number
  prevRank: number | null
  delta: BoardRow['delta']
}

/** 单只基金在所有渠道榜单上的位置：基金详情里「渠道露出」用 */
export function fundPositions(code: string): FundPosition[] {
  const rows: FundPosition[] = []
  for (const channel of CHANNELS) {
    for (const board of BOARDS) {
      const hit = boardSnapshot(channel, board).rows.find(row => row.code === code)
      if (!hit) continue
      rows.push({ channel, board, rank: hit.rank, prevRank: hit.prevRank, delta: hit.delta })
    }
  }
  return rows.sort((a, b) => a.rank - b.rank)
}

/**
 * 一个产品铺在哪些平台：几个渠道上榜、上了几个榜、最佳名次。
 * 机构端关心的是「同一只产品在不同平台的存在感不一样」，所以渠道维度要能一眼分开。
 */
export type ProductPlatforms = {
  channels: Array<{ channel: Channel; boards: number; bestRank: number }>
  boardCount: number
  slots: number
}

export function productPlatforms(code: string): ProductPlatforms {
  const channels: ProductPlatforms['channels'] = []
  let boardCount = 0
  for (const channel of CHANNELS) {
    let boards = 0
    let bestRank = Number.POSITIVE_INFINITY
    for (const board of BOARDS) {
      const hit = boardSnapshot(channel, board).rows.find(row => row.code === code)
      if (!hit) continue
      boards += 1
      bestRank = Math.min(bestRank, hit.rank)
    }
    if (boards > 0) {
      boardCount += boards
      channels.push({ channel, boards, bestRank })
    }
  }
  const slots = fundPlacements(code).length
  return { channels, boardCount, slots }
}

/** 单只基金出现在哪些展位里 */
export function fundPlacements(code: string): Array<Placement & { channel: Channel }> {
  const rows: Array<Placement & { channel: Channel }> = []
  for (const channel of CHANNELS) {
    for (const slot of placements(channel)) {
      if (slot.products.includes(code)) rows.push({ ...slot, channel })
    }
  }
  return rows
}

/** 榜单日期：offset=0 是观察日，往前推 offset 天 */
export function dayOfOffset(offset: number) {
  return new Date(Date.parse(`${END_DATE}T00:00:00Z`) - offset * 86400000).toISOString().slice(0, 10)
}

export type BoardTrend = {
  periods: string[]
  series: Array<{ id: string; name: string; ranks: Array<number | null>; color?: string; isUs: boolean }>
}

/**
 * 近 N 天同一渠道同一榜单的名次轨迹。
 * 名次是「当天在榜第几」，掉出前十的那天留空，让曲线断开而不是假装还在。
 */
export function boardTrend(channel: Channel, board: Board, days = 7, dayOffset = 0): BoardTrend {
  const periods: string[] = []
  const orders: string[][] = []
  for (let offset = dayOffset + days - 1; offset >= dayOffset; offset -= 1) {
    periods.push(dayOfOffset(offset).slice(5))
    orders.push(boardOrder(channel, board, offset))
  }
  const codes = new Set(orders.flat())
  const series = universe
    .filter(item => codes.has(item.fund.code))
    .map(item => ({
      id: item.fund.code,
      name: item.fund.name.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, ''),
      ranks: orders.map(order => {
        const index = order.indexOf(item.fund.code)
        return index < 0 ? null : index + 1
      }),
      isUs: item.isUs,
      color: item.isUs ? '#2e6aff' : '#c7d0e0',
    }))
    .sort((a, b) => {
      const left = a.ranks.at(-1) ?? 99
      const right = b.ranks.at(-1) ?? 99
      return left - right
    })
  return { periods, series }
}

/** 连续在榜天数：从观察日往回数，连续留在前十的天数 */
export function boardStreak(channel: Channel, board: Board, code: string, limit = 30, dayOffset = 0) {
  let days = 0
  for (let offset = dayOffset; offset < dayOffset + limit; offset += 1) {
    if (!boardOrder(channel, board, offset).includes(code)) break
    days += 1
  }
  return days
}

export type OwnerBoardStat = {
  channel: Channel
  onBoard: number
  /** 命中过几个榜单（最多等于榜单数） */
  boardsHit: number
  boardCount: number
  newToday: number
  droppedToday: number
  bestRank: number | null
}

/** 公司维度：每个渠道占了多少榜位、今天新上几个、掉几个、最好第几 */
export function ownerBoardStats(owner: string): OwnerBoardStat[] {
  return CHANNELS.map(channel => {
    let onBoard = 0
    let boardsHit = 0
    let newToday = 0
    let droppedToday = 0
    let bestRank: number | null = null
    for (const board of BOARDS) {
      const snapshot = boardSnapshot(channel, board)
      let hitThisBoard = false
      for (const row of snapshot.rows) {
        if (row.owner !== owner) continue
        onBoard += 1
        hitThisBoard = true
        if (row.delta === 'new') newToday += 1
        bestRank = bestRank === null ? row.rank : Math.min(bestRank, row.rank)
      }
      if (hitThisBoard) boardsHit += 1
      droppedToday += snapshot.dropped.filter(row => row.owner === owner).length
    }
    return { channel, onBoard, boardsHit, boardCount: BOARDS.length, newToday, droppedToday, bestRank }
  })
}

/** 观察日：所有「变化」都以 END_DATE 为今天、前一天为昨天 */
export const TODAY = END_DATE
export const YESTERDAY = new Date(Date.parse(`${END_DATE}T00:00:00Z`) - 86400000).toISOString().slice(0, 10)

export type ChannelChangeKind = 'on' | 'off' | 'shelf-on' | 'shelf-off'

/**
 * 一条渠道变化：某观察日，某只基金在某个渠道榜单上的进出，或在某个展位上的进出。
 * 只有「昨天有可比快照」才算变化——没有前一日快照的，这里不出现，也不按持平记。
 */
export type ChannelChange = {
  key: string
  kind: ChannelChangeKind
  channel: Channel
  /** 榜单变化才有；展位变化为 null */
  board: Board | null
  /** 展位变化才有；榜单变化为 null */
  slot: string | null
  slotId: string | null
  code: string
  name: string
  isUs: boolean
  /** 今天第几名（新上榜／展位进榜时才有） */
  rank: number | null
  /** 上次第几名（掉榜／撤出展位时才有） */
  prevRank: number | null
  date: string
  previousDate: string
}

const CHANGE_ORDER: Record<ChannelChangeKind, number> = { on: 0, off: 1, 'shelf-on': 2, 'shelf-off': 3 }

/** 逐日对比是纯函数计算，同一天只算一次 */
const changeCache = new Map<number, ChannelChange[]>()

/** 一个观察日内，全部渠道的上榜、掉榜与展位进出 */
export function channelChanges(dayOffset = 0): ChannelChange[] {
  const cached = changeCache.get(dayOffset)
  if (cached) return cached
  const date = dayOfOffset(dayOffset)
  const previousDate = dayOfOffset(dayOffset + 1)
  const rows: ChannelChange[] = []
  const push = (row: Omit<ChannelChange, 'date' | 'previousDate'>) => rows.push({ ...row, date, previousDate })

  for (const channel of CHANNELS) {
    for (const board of BOARDS) {
      const snapshot = boardSnapshot(channel, board, dayOffset)
      for (const row of snapshot.rows) {
        if (row.delta !== 'new') continue
        push({
          key: `${channel}|${board}|on|${row.code}`,
          kind: 'on',
          channel,
          board,
          slot: null,
          slotId: null,
          code: row.code,
          name: row.name,
          isUs: row.isUs,
          rank: row.rank,
          prevRank: null,
        })
      }
      for (const row of snapshot.dropped) {
        push({
          key: `${channel}|${board}|off|${row.code}`,
          kind: 'off',
          channel,
          board,
          slot: null,
          slotId: null,
          code: row.code,
          name: row.name,
          isUs: row.isUs,
          rank: null,
          prevRank: row.prevRank,
        })
      }
    }

    // 展位：同一天同一展位逐位对比承接产品，进出各记一条
    const current = placements(channel, dayOffset)
    const previous = placements(channel, dayOffset + 1)
    for (const slot of current) {
      // 没有前一日同 id 的展位快照就不算进出，避免把「没快照」当成全部新进
      const before = previous.find(item => item.id === slot.id)
      if (!before) continue
      const entries = (kind: 'shelf-on' | 'shelf-off', products: string[], positionOf: (code: string) => number) => {
        for (const code of products) {
          const fund = resolveFund(code)
          if (!fund) continue
          push({
            key: `${slot.id}|${kind}|${code}`,
            kind,
            channel,
            board: null,
            slot: slot.slot,
            slotId: slot.id,
            code,
            name: fund.fund.name,
            isUs: fund.isUs,
            rank: kind === 'shelf-on' ? positionOf(code) : null,
            prevRank: kind === 'shelf-off' ? positionOf(code) : null,
          })
        }
      }
      const previousProducts = before.products
      entries(
        'shelf-on',
        slot.products.filter(code => !previousProducts.includes(code)),
        code => slot.products.indexOf(code) + 1,
      )
      entries(
        'shelf-off',
        previousProducts.filter(code => !slot.products.includes(code)),
        code => previousProducts.indexOf(code) + 1,
      )
    }
  }

  // 本司在前，其次按「新上榜 → 掉榜 → 展位」，同组按名次
  const sorted = rows.sort(
    (a, b) =>
      Number(b.isUs) - Number(a.isUs) ||
      CHANGE_ORDER[a.kind] - CHANGE_ORDER[b.kind] ||
      (a.rank ?? a.prevRank ?? 99) - (b.rank ?? b.prevRank ?? 99) ||
      a.channel.localeCompare(b.channel, 'zh-Hans-CN'),
  )
  changeCache.set(dayOffset, sorted)
  return sorted
}

/** 本司在某观察日的渠道变化 */
export function ourChannelChanges(dayOffset = 0) {
  return channelChanges(dayOffset).filter(row => row.isUs)
}

/** 单只产品在某观察日的渠道变化：产品列表「渠道变化」列用 */
export function fundChannelChanges(code: string, dayOffset = 0) {
  return channelChanges(dayOffset).filter(row => row.code === code)
}

/** 变化按类型计数，页面只报非零项 */
export function changeCounts(rows: ChannelChange[]) {
  return {
    on: rows.filter(row => row.kind === 'on').length,
    off: rows.filter(row => row.kind === 'off').length,
    shelf: rows.filter(row => row.kind === 'shelf-on' || row.kind === 'shelf-off').length,
  }
}
