/**
 * 示例数据：只用于效果验证。所有指标都由这里的行数据现场算出，
 * 不接受任何写死的“结果数字”。
 */

import { EMPTY } from '@/lib/format'
import { KOL_REAL_CODE, kolCreators, kolHoldings, kolNav, kolOperations, type KolNavPoint } from './kol-real'
import { HOUSE_CODES, HOUSE_COMPANY, HOUSE_FUNDS, houseHoldingsOf, houseKols, houseNavOf, houseOpsOf } from './house'

export const END_DATE = '2026-11-13'
export { HOUSE_COMPANY }

export function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TRADING_DAYS = 260

export function shiftDays(base: string, days: number) {
  const d = new Date(`${base}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** 最近 260 个交易日（跳过周末），升序 */
export const tradingDays: string[] = (() => {
  const out: string[] = []
  // 从观察日当天开始往前推（cursor 先减 1，所以初值取 1 才能包含 END_DATE 本身）
  let cursor = 1
  while (out.length < TRADING_DAYS) {
    cursor -= 1
    const day = shiftDays(END_DATE, cursor)
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
    if (weekday !== 0 && weekday !== 6) out.push(day)
  }
  return out.reverse()
})()

export type Fund = {
  code: string
  name: string
  share: 'A' | 'C' | typeof EMPTY
  shareCode: string
  category: string
  theme: string
  aum: number
  inception: string
  manager: string
  vol: number
  drift: number
}

const houseFunds: Fund[] = HOUSE_FUNDS.map(item => ({
  code: item.code,
  name: item.name,
  share: (item.share === 'E' ? EMPTY : item.share === 'A/C' ? 'A' : item.share) as Fund['share'],
  shareCode: item.code,
  category: item.fundType.startsWith('QDII') ? 'QDII' : item.fundType.startsWith('债券') ? '债券型' : '指数型',
  theme: item.theme,
  aum: item.aumYi * 1e8,
  inception: item.estabDate,
  manager: item.managers,
  vol: 0.02,
  drift: 0.0004,
}))

export const funds: Fund[] = [
  ...houseFunds,
  { code: '012345', name: '中证半导体 ETF 联接', share: 'A', shareCode: '012345', category: '指数型', theme: '半导体', aum: 38.6e8, inception: '2021-03-18', manager: '林澈', vol: 0.026, drift: 0.0007 },
  { code: '012345', name: '中证半导体 ETF 联接', share: 'C', shareCode: '012346', category: '指数型', theme: '半导体', aum: 21.4e8, inception: '2021-03-18', manager: '林澈', vol: 0.026, drift: 0.0007 },
  { code: '023456', name: '中证 A500 指数增强', share: 'A', shareCode: '023456', category: '指数增强', theme: '宽基', aum: 54.2e8, inception: '2023-09-11', manager: '周慕', vol: 0.014, drift: 0.0004 },
  { code: '013579', name: '恒生科技 ETF 联接（QDII）', share: 'A', shareCode: '013579', category: 'QDII', theme: '港股科技', aum: 27.9e8, inception: '2020-11-05', manager: '许南', vol: 0.031, drift: 0.0005 },
  { code: '004253', name: '黄金 ETF 联接', share: 'A', shareCode: '004253', category: '商品型', theme: '黄金', aum: 44.1e8, inception: '2019-06-20', manager: '高闻', vol: 0.009, drift: 0.0006 },
  { code: '008114', name: '中证红利低波指数', share: 'A', shareCode: '008114', category: '指数型', theme: '红利', aum: 19.7e8, inception: '2022-04-27', manager: '沈知白', vol: 0.011, drift: 0.0003 },
  { code: '006788', name: '稳健中短债债券', share: 'A', shareCode: '006788', category: '债券型', theme: '中短债', aum: 88.3e8, inception: '2018-12-14', manager: '吴宪', vol: 0.0016, drift: 0.0001 },
  { code: '010377', name: '港股通高股息指数', share: 'A', shareCode: '010377', category: '指数型', theme: '高股息', aum: 15.2e8, inception: '2022-08-09', manager: '沈知白', vol: 0.013, drift: 0.0004 },
  { code: '017811', name: '东方人工智能主题混合C', share: 'C', shareCode: '017811', category: '混合型', theme: '人工智能', aum: 277.34e8, inception: '2023-02-22', manager: '严凯', vol: 0.03, drift: 0.0005 },
]

/** 每只基金 260 日净值 + 基准净值，seed 固定，刷新不变 */
export function navSeries(fund: Fund) {
  const seed = Number(fund.shareCode)
  const excess = mulberry32(seed)
  const market = mulberry32(seed + 7)
  let nav = 1
  let bench = 1
  return tradingDays.map((date, index) => {
    const marketStep = 0.0005 + (market() - 0.5) * fund.vol * 1.05
    const alpha =
      fund.drift * 0.4 + (excess() - 0.5) * fund.vol * 0.5 + Math.sin(index / 21) * fund.vol * 0.16
    bench = Math.max(0.5, bench * (1 + marketStep))
    nav = Math.max(0.35, nav * (1 + marketStep * 0.94 + alpha))
    return { date, nav: Number(nav.toFixed(4)), bench: Number(bench.toFixed(4)) }
  })
}

export type Creator = {
  id: string
  name: string
  handle: string
  platform: string
  label: string
  fans: number
  monthReturn: number
  /** kol = 真采达人（lktc_kol），mock = 示例达人 */
  source: 'kol' | 'mock'
  /** 真采达人只有近 1 年收益（lktc_kol_metric.rate_1y），示例达人才有近 1 月 */
  yearReturn?: number
}

const creatorSeeds: [string, string, string, string][] = [
  ['长夏理财记', 'changxia', '蚂蚁财富', '长期配置'],
  ['散户乙的实盘', 'sanhuyi', '天天基金', '实盘记录'],
  ['半导体周期观察', 'semi_cycle', '蚂蚁财富', '指数研究'],
  ['老陈做配置', 'laochen', '雪球', '长期配置'],
  ['量化的日常', 'quant_daily', '蚂蚁财富', '指数研究'],
  ['红利退休计划', 'dividend_plan', '天天基金', '长期配置'],
  ['港股老兵', 'hk_veteran', '雪球', '实盘记录'],
  ['阿May的基金账本', 'amay', '小红书', '基金观察'],
  ['科技ETF猎手', 'etf_hunter', '蚂蚁财富', '指数研究'],
  ['稳健派老张', 'laozhang', '天天基金', '长期配置'],
  ['医药十年', 'pharma10', '雪球', '基金观察'],
  ['债基小白鼠', 'bondlab', '天天基金', '实盘记录'],
]

const mockCreators: Creator[] = creatorSeeds.map(([name, handle, platform, label], index) => ({
  id: `c${index + 1}`,
  name,
  handle,
  platform,
  label,
  fans: 3200 + ((index * 7919) % 62000),
  source: 'mock',
  monthReturn: Number((((index * 37) % 160) / 10 - 4.2).toFixed(2)),
}))

const parseFans = (text: string) => {
  if (!text) return 0
  if (text.endsWith('w+')) return Math.round(Number(text.slice(0, -2)) * 10000)
  if (text.endsWith('w')) return Math.round(Number(text.slice(0, -1)) * 10000)
  return Number(text) || 0
}

/** 示例达人在前（示例基金只从这一段取人），真采达人在后（由 kol_id 引用） */
const houseCreators: Creator[] = houseKols.map(item => ({
  id: item.id,
  name: item.name,
  handle: item.id.slice(-6),
  platform: item.platform,
  fans: 0,
  monthReturn: 0,
  label: '达人实盘',
  source: 'kol',
}))

export const creators: Creator[] = [
  ...houseCreators,
  ...mockCreators,
  ...kolCreators.map(item => ({
    id: item.id,
    name: item.name,
    handle: item.id.slice(-6),
    platform: item.platform,
    label: '达人实盘',
    fans: parseFans(item.followers),
    source: 'kol' as const,
    monthReturn: 0,
    yearReturn: item.rate1y ?? undefined,
  })),
]

export type Holding = {
  id: string
  creatorId: string
  shareCode: string
  amount: number
  returnRate: number
  firstDate: string
}

export type Operation = {
  id: string
  creatorId: string
  shareCode: string
  day: string
  direction: 'buy' | 'sell'
  kind: 'manual' | 'plan' | 'convert'
  amount: number
  pending: boolean
}

export type Post = {
  id: string
  creatorId: string
  shareCode: string
  title: string
  type: '基金笔记' | '实盘动态'
  day: string
  reads: number
  likes: number
  comments: number
  /** 同一达人在多个平台都有账号，内容必须按平台区分 */
  platform: string
  /** 还没有采到真实内容时标示例，界面上要看得见 */
  demo?: boolean
}

/** 同一只基金下的多位达人不能共用一句话，按主题生成一组互不相同的标题 */
const POST_TITLE_PATTERNS = [
  '{theme}这一波，我按计划分批上车',
  '{theme}回调后，我先看仓位再动手',
  '{theme}反弹之后，我会继续拿着吗？',
  '{theme}高位区，我更看重仓位而不是点位',
  '{theme}的坑我在去年踩过一次',
  '{theme}：这是我第三次分批建仓',
  '{theme}拿到现在，成本已经不是重点',
  '{theme}换手前，我把加仓节奏放慢了',
]

function postTitles(theme: string) {
  return POST_TITLE_PATTERNS.map(pattern => pattern.replace('{theme}', theme))
}

function buildFundRows(fund: Fund) {
  const seed = Number(fund.shareCode)
  const rand = mulberry32(seed)
  const holdings: Holding[] = []
  const operations: Operation[] = []
  const posts: Post[] = []

  const holders = 6 + (seed % 6)
  creators.slice(0, holders + 6).forEach((creator, index) => {
    if (index < holders) {
      holdings.push({
        id: `${fund.shareCode}-${creator.id}`,
        creatorId: creator.id,
        shareCode: fund.shareCode,
        amount: Math.round((4 + rand() * 78) * 10000),
        returnRate: Number((rand() * 26 - 7).toFixed(2)),
        firstDate: shiftDays(END_DATE, -(18 + Math.round(rand() * 420))),
      })
    }

    const ops = 1 + Math.floor(rand() * 4)
    for (let i = 0; i < ops; i += 1) {
      /** 近三天分布约 30%，其余铺到 120 天：今日/昨日对比才有意义，不会永远是 0 */
      const roll = rand()
      const lag = roll < 0.08 ? 0 : roll < 0.18 ? 1 : roll < 0.3 ? 2 : 3 + Math.floor(rand() * 118)
      const day = shiftDays(END_DATE, -lag)
      operations.push({
        id: `${fund.shareCode}-${creator.id}-${i}`,
        creatorId: creator.id,
        shareCode: fund.shareCode,
        day,
        direction: rand() > 0.36 ? 'buy' : 'sell',
        kind: rand() > 0.82 ? 'plan' : rand() > 0.9 ? 'convert' : 'manual',
        amount: Math.round((0.6 + rand() * 12) * 10000),
        pending: lag <= 2 && rand() < 0.5,
      })
    }

    if (index % 5 === 0 && seed % 4 === 0) {
      operations.push({
        id: `${fund.shareCode}-${creator.id}-pending`,
        creatorId: creator.id,
        shareCode: fund.shareCode,
        day: shiftDays(END_DATE, -(1 + ((seed + index) % 4))),
        direction: seed % 3 === 0 ? 'sell' : 'buy',
        kind: 'manual',
        amount: Math.round((1 + rand() * 6) * 10000),
        pending: true,
      })
    }

    if (rand() > 0.35) {
      posts.push({
        id: `${fund.shareCode}-${creator.id}-p`,
        creatorId: creator.id,
        shareCode: fund.shareCode,
        title: postTitles(fund.theme)[index % postTitles(fund.theme).length],
        type: rand() > 0.5 ? '基金笔记' : '实盘动态',
        day: shiftDays(END_DATE, -Math.floor(rand() * 75)),
        reads: Math.round(1200 + rand() * 14000),
        likes: Math.round(40 + rand() * 700),
        comments: Math.round(3 + rand() * 120),
        platform: creator.platform,
      })
    }
  })

  return { holdings, operations, posts }
}

const cache = new Map<string, ReturnType<typeof buildFundRows>>()

/** 017811 的持仓与流水来自采集库；内容还没有真实采集，先给示例内容并标 demo，接口就绪后整体替换 */
function realKolRows() {
  const holdings: Holding[] = kolHoldings.map((item, index) => ({
    id: `${KOL_REAL_CODE}-h${index}`,
    creatorId: item.kolId,
    shareCode: KOL_REAL_CODE,
    amount: item.amount,
    returnRate: item.holdRate,
    firstDate: '',
  }))
  const operations: Operation[] = kolOperations.map((item, index) => ({
    id: `${KOL_REAL_CODE}-o${index}`,
    creatorId: item.kolId,
    shareCode: KOL_REAL_CODE,
    day: item.day,
    direction: item.kind === 'sell' ? 'sell' : 'buy',
    kind: item.kind === 'plan' ? 'plan' : item.kind === 'convert' ? 'convert' : 'manual',
    amount: item.amount,
    pending: item.pending,
  }))
  // 内容维度尚未采集：用持仓达人按平台生成一组示例，界面明确标注「示例内容」
  const rand = mulberry32(20261113)
  const exampleAuthors = [...new Set(holdings.toSorted((a, b) => b.amount - a.amount).map(row => row.creatorId))]
    .flatMap(id => kolCreators.filter(creator => creator.id === id))
    .slice(0, 8)
  const posts: Post[] = exampleAuthors.map((creator, index) => ({
    id: `${KOL_REAL_CODE}-p${index}`,
    creatorId: creator.id,
    shareCode: KOL_REAL_CODE,
    title: postTitles('人工智能')[index % postTitles('人工智能').length],
    type: index % 3 === 0 ? '实盘动态' : '基金笔记',
    day: shiftDays(END_DATE, -(1 + Math.floor(rand() * 26))),
    reads: Math.round(900 + rand() * 12000),
    likes: Math.round(30 + rand() * 520),
    comments: Math.round(2 + rand() * 90),
    platform: creator.platform,
    demo: true,
  }))
  return { holdings, operations, posts }
}

function houseRows(code: string) {
  const holdings: Holding[] = houseHoldingsOf(code).map((item, index) => ({
    id: `${code}-h${index}`,
    creatorId: item.kolId,
    shareCode: code,
    amount: item.amount,
    returnRate: item.returnRate,
    firstDate: '',
  }))
  const operations: Operation[] = houseOpsOf(code).map((item, index) => ({
    id: `${code}-o${index}`,
    creatorId: item.kolId,
    shareCode: code,
    day: item.day,
    direction: item.kind === 'sell' ? 'sell' : 'buy',
    kind: item.kind === 'plan' || item.kind === 'auto' ? ('plan' as const) : ('manual' as const),
    amount: item.amount,
    pending: item.pending,
  }))
  return { holdings, operations, posts: [] as Post[] }
}

/** 该产品在采集里有没有「持仓快照批次」；没有的话页面要显示「未观察」，不能显示 0 人 */
export function hasHoldingsSnapshot(shareCode: string) {
  if (HOUSE_CODES.has(shareCode)) return houseHoldingsOf(shareCode).length > 0
  return true
}

/** 只有本司切片与已接入的同业样本提供观察记录。 */
export function hasObservedCreatorData(code: string) {
  return HOUSE_CODES.has(code) || code === KOL_REAL_CODE
}

export function fundShares(code?: string) {
  if (!code) return []
  const exact = funds.find(fund => fund.shareCode === code)
  const group = funds.filter(fund => fund.code === code)
  return group.length > 0 ? group : exact ? [exact] : []
}

export function fundRows(fund: Fund) {
  let rows = cache.get(fund.shareCode)
  if (!rows) {
    rows = HOUSE_CODES.has(fund.shareCode)
      ? houseRows(fund.shareCode)
      : fund.shareCode === KOL_REAL_CODE
        ? realKolRows()
        : buildFundRows(fund)
    cache.set(fund.shareCode, rows)
  }
  return rows
}

/** 区间内的已确认操作 */
export function confirmedOparations(fund: Fund, from: string, to: string) {
  return fundRows(fund).operations.filter(o => o.day >= from && o.day <= to && !o.pending)
}

export function pendingCount(fund: Fund, from: string, to: string) {
  return fundRows(fund).operations.filter(o => o.day >= from && o.day <= to && o.pending).length
}

export function shiftRange(days: number) {
  const to = END_DATE
  const from = shiftDays(END_DATE, -days + 1)
  return { from, to }
}

/** 真采基金的净值只来自 lktc_mkt_fund_nav（单位净值），没有基准序列，bench 返回 null 而不是编一条 */
export function navSeriesFor(fund: Fund): { date: string; nav: number; bench: number | null }[] {
  if (HOUSE_CODES.has(fund.shareCode)) return houseNavOf(fund.shareCode).map(point => ({ date: point.date, nav: point.nav, bench: null }))
  if (fund.shareCode === KOL_REAL_CODE) return kolNav.map((point: KolNavPoint) => ({ date: point.date, nav: point.nav, bench: null }))
  return navSeries(fund)
}

export function heldDays(firstDate: string): number | null {
  const start = Date.parse(`${firstDate}T00:00:00Z`)
  if (Number.isNaN(start)) return null
  return Math.max(1, Math.round((Date.parse(`${END_DATE}T00:00:00Z`) - start) / 86400000))
}

/** 起始日不可核实（如采集侧只给观察日快照）时返回「—」，不编造天数 */
export function heldDaysText(firstDate: string) {
  const days = heldDays(firstDate)
  return days === null ? EMPTY : `${days} 天`
}

const cnAmount = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** 不足 0.01 万的真采小额操作按元显示，避免出现「0.00 万」这种读不出大小的数 */
export function wan(value: number) {
  if (value !== 0 && Math.abs(value) < 100) return `${Math.round(value)} 元`
  return `${cnAmount.format(Number((value / 10000).toFixed(2)))} 万`
}
export function pct(value: number) {
  return `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}%`
}
export function signedWan(value: number) {
  return `${value >= 0 ? '+' : '−'}${wan(Math.abs(value))}`
}

/** 一条产品线：同一只基金的 A/C 份额合并成一个产品 */
export type ProductLine = {
  code: string
  name: string
  category: string
  theme: string
  manager: string
  inception: string
  aum: number
  shares: Fund[]
}

export const productLines: ProductLine[] = (() => {
  const map = new Map<string, ProductLine>()
  for (const fund of funds) {
    const line = map.get(fund.code)
    if (line) {
      line.aum += fund.aum
      line.shares.push(fund)
      continue
    }
    map.set(fund.code, {
      code: fund.code,
      name: fund.name,
      category: fund.category,
      theme: fund.theme,
      manager: fund.manager,
      inception: fund.inception,
      aum: fund.aum,
      shares: [fund],
    })
  }
  return [...map.values()]
})()

/**
 * 本司产品线：真采样本按库里的真实归属（lktc_fund_master.company_name）属于同业，
 * 不进入「我的产品」。productLines 仍保留全量，供达人页把持仓映射成产品名。
 */
export const ourProductLines: ProductLine[] = productLines.filter(line => HOUSE_CODES.has(line.code))

export type ProductStats = {
  holders: number
  holdingsValue: number
  netInflow: number
  pending: number
  posts: number
}

/** 产品线在区间内的汇总：同一达人的 A/C 持仓合并，操作与内容跨份额相加 */
export function productStats(line: ProductLine, days: number): ProductStats {
  const { from, to } = shiftRange(days)
  const byCreator = new Map<string, number>()
  let netInflow = 0
  let pending = 0
  let posts = 0

  for (const fund of line.shares) {
    const rows = fundRows(fund)
    for (const holding of rows.holdings) {
      byCreator.set(holding.creatorId, (byCreator.get(holding.creatorId) ?? 0) + holding.amount)
    }
    for (const operation of rows.operations) {
      if (operation.day < from || operation.day > to) continue
      if (operation.pending) {
        pending += 1
        continue
      }
      netInflow += operation.direction === 'buy' ? operation.amount : -operation.amount
    }
    posts += rows.posts.filter(post => post.day >= from && post.day <= to).length
  }

  let holdingsValue = 0
  for (const amount of byCreator.values()) holdingsValue += amount

  return { holders: byCreator.size, holdingsValue, netInflow, pending, posts }
}
