/**
 * 基金质地（机构尽调视角）的示例数据。
 *
 * 字段与库表一一对应，后端按同一形状返回即可替换：
 * - perf        → lktc_fund_curve(series='perf')
 * - drawdown    → lktc_fund_curve(series='dd_curve')
 * - ranks       → lktc_fund_return_rank
 * - scale       → lktc_fund_scale_quarter
 * - holdings    → lktc_fund_holding
 * - investor    → lktc_fund_investor_structure
 * - buckets     → lktc_fund_holder_bucket
 * - identity    → lktc_fund_master
 *
 * 数值是按产品种子生成的示例，唯一硬约束是自洽：曲线末点必须等于排名表的同区间收益。
 */
import { END_DATE, type Fund, funds, mulberry32 } from './market'
import { isRealFund, realDates, realFunds, realHs300, type RealFund } from './real-funds'
import { HOUSE_COMPANY, HOUSE_FUNDS, houseNavOf, isHouseFund } from './house'
import { resolveFund } from './industry'
import { KOL_REAL_CODE, KOL_REAL_META, kolNav } from './kol-real'

export type PeriodKey = 'oneMonth' | 'threeMonth' | 'sixMonth' | 'oneYear' | 'threeYear'

export const PERIODS: { key: PeriodKey; label: string; days: number }[] = [
  { key: 'oneMonth', label: '近 1 月', days: 22 },
  { key: 'threeMonth', label: '近 3 月', days: 63 },
  { key: 'sixMonth', label: '近 6 月', days: 126 },
  { key: 'oneYear', label: '近 1 年', days: 243 },
  { key: 'threeYear', label: '近 3 年', days: 730 },
]

/** 四条线：本基金 / 跟踪指数 / 同类平均 / 沪深 300，纵值是区间累计收益（%） */
export type PerfPoint = { date: string; fund: number; track: number | null; peer: number | null; hs300: number | null }
export type DrawdownPoint = { date: string; dd: number }
export type RankLevel = 'EXCELLENT' | 'GOOD' | 'MEDIUM' | 'BAD'

/** 区间标识：示例数据用 PeriodKey 口径，真采数据沿用蚂蚁财富的 period_key */
export type RankKey =
  | PeriodKey
  | 'sinceEstablishment'
  | 'lastWeek'
  | 'lastMonth'
  | 'lastQuarter'
  | 'lastHalfYear'
  | 'lastYear'
  | 'yield2Year'
  | 'yield3Year'
  | 'yield5Year'
  | 'thisYear'

export type RankRow = {
  key: RankKey
  label: string
  returnPct: number
  peerAvgPct: number
  rankNo: number | null
  rankCount: number | null
  level: RankLevel | null
}

export type ScaleRow = { reportDate: string; sizeYuan: number; changeYuan: number }
export type TopHolding = {
  rankNo: number
  stockName: string
  stockCode: string
  weightPct: number
  quarterChangePct: number | null
  industry: string | null
}
export type InvestorStructure = { holderDate: string; personalPct: number; institutionPct: number; sharesText: string }
export type HolderBucket = {
  rangeLabel: string
  holderPct: number
  avgHoldDays: number
  avgTradeFreq: number
}

export type FundDossier = {
  identity: {
    code: string
    shortName: string
    companyName: string
    fundType: string
    riskLevel: string
    estabDate: string
    managers: string
    benchmark: string
    managementFeePct: number
    custodyFeePct: number
    assetSizeYuan: number
    sizeDate: string
  }
  perf: Record<PeriodKey, PerfPoint[]>
  drawdown: DrawdownPoint[]
  maxDrawdown: { pct: number; from: string; to: string }
  ranks: RankRow[]
  scale: ScaleRow[]
  holdings: TopHolding[]
  investor: InvestorStructure
  buckets: HolderBucket[]
  /** 哪些区块有真实数据：没有的整块不渲染，不用示例填充 */
  available: {
    perf: boolean
    sameIndex: boolean
    ranks: boolean
    scale: boolean
    investor: boolean
    holdings: boolean
  }
  meta: { anchor: string; coverageKnown: boolean; source: 'real' | 'demo' | 'kol' | 'house' | 'peer' }
}

const STOCKS: Record<string, [string, string, string][]> = {
  半导体: [
    ['中芯国际', '688981', '半导体'],
    ['北方华创', '002371', '半导体设备'],
    ['海光信息', '688041', '集成电路'],
    ['寒武纪', '688256', '集成电路'],
    ['韦尔股份', '603501', '半导体设计'],
    ['中微公司', '688012', '半导体设备'],
    ['澜起科技', '688008', '集成电路'],
    ['兆易创新', '603986', '半导体设计'],
    ['长电科技', '600584', '封装测试'],
    ['沪硅产业', '688126', '半导体材料'],
  ],
  宽基: [
    ['贵州茅台', '600519', '食品饮料'],
    ['宁德时代', '300750', '电力设备'],
    ['中国平安', '601318', '非银金融'],
    ['招商银行', '600036', '银行'],
    ['美的集团', '000333', '家用电器'],
    ['长江电力', '600900', '公用事业'],
    ['紫金矿业', '601899', '有色金属'],
    ['比亚迪', '002594', '汽车'],
    ['中际旭创', '300308', '通信'],
    ['恒瑞医药', '600276', '医药生物'],
  ],
  港股科技: [
    ['腾讯控股', '00700', '互联网'],
    ['阿里巴巴-W', '09988', '互联网'],
    ['美团-W', '03690', '本地生活'],
    ['小米集团-W', '01810', '消费电子'],
    ['快手-W', '01024', '互联网'],
    ['中芯国际', '00981', '半导体'],
    ['京东集团-SW', '09618', '电商'],
    ['网易-S', '09999', '互联网'],
    ['百度集团-SW', '09888', '互联网'],
    ['比亚迪股份', '01211', '汽车'],
  ],
  黄金: [
    ['紫金矿业', '601899', '有色金属'],
    ['山东黄金', '600547', '有色金属'],
    ['中金黄金', '600489', '有色金属'],
    ['赤峰黄金', '600988', '有色金属'],
    ['银泰黄金', '000975', '有色金属'],
    ['湖南黄金', '002155', '有色金属'],
    ['西部黄金', '601069', '有色金属'],
    ['招金矿业', '01818', '有色金属'],
    ['灵宝黄金', '03330', '有色金属'],
    ['中国黄金', '600916', '有色金属'],
  ],
  红利: [
    ['中国神华', '601088', '煤炭'],
    ['长江电力', '600900', '公用事业'],
    ['工商银行', '601398', '银行'],
    ['农业银行', '601288', '银行'],
    ['中国石油', '601857', '石油石化'],
    ['中国移动', '600941', '通信'],
    ['陕西煤业', '601225', '煤炭'],
    ['大秦铁路', '601006', '交通运输'],
    ['中国建筑', '601668', '建筑装饰'],
    ['中信银行', '601998', '银行'],
  ],
  中短债: [
    ['国开 2103', '210203', '政策性金融债'],
    ['国开 2202', '220202', '政策性金融债'],
    ['农发 2003', '200403', '政策性金融债'],
    ['国债 2206', '220006', '国债'],
    ['铁道债 12', '1180227', '企业债'],
    ['国开 1902', '190205', '政策性金融债'],
    ['进出口 2002', '200302', '政策性金融债'],
    ['中票 AAA03', '102001', '中期票据'],
    ['国债 2101', '210001', '国债'],
    ['金融债 2005', '200205', '商业银行债'],
  ],
  创新药: [
    ['恒瑞医药', '600276', '医药生物'],
    ['药明康德', '603259', '医药生物'],
    ['百济神州', '688235', '医药生物'],
    ['信达生物', '01801', '医药生物'],
    ['科伦药业', '002422', '医药生物'],
    ['复星医药', '600196', '医药生物'],
    ['智飞生物', '300122', '医药生物'],
    ['康龙化成', '300759', '医药生物'],
    ['华东医药', '000963', '医药生物'],
    ['恩华药业', '002262', '医药生物'],
  ],
  高股息: [
    ['中国海洋石油', '00883', '石油石化'],
    ['中国移动', '00941', '通信'],
    ['汇丰控股', '00005', '银行'],
    ['中国银行', '03988', '银行'],
    ['中国神华', '01088', '煤炭'],
    ['建设银行', '00939', '银行'],
    ['中国石油股份', '00857', '石油石化'],
    ['长江基建', '01038', '公用事业'],
    ['华润电力', '00836', '公用事业'],
    ['中国电信', '00728', '通信'],
  ],
}

/** 从 END_DATE 回推 n 个交易日（跳过周末） */
function backDays(n: number): string[] {
  const out: string[] = []
  const cursor = new Date(`${END_DATE}T00:00:00Z`)
  while (out.length < n) {
    const weekday = cursor.getUTCDay()
    if (weekday !== 0 && weekday !== 6) out.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return out.reverse()
}

/** 生成一条终点被钉死的累计收益路径（%），保证末点等于目标收益 */
function path(seed: () => number, days: number, target: number, vol: number, dates: string[]) {
  const raw: number[] = []
  let value = 0
  for (let i = 0; i < days; i += 1) {
    value += (seed() - 0.5) * vol + target / days
    raw.push(value)
  }
  const end = raw[raw.length - 1] || 1
  const fix = (target - end) / days
  return raw.map((v, i) => ({ date: dates[i], value: Number((v + fix * (i + 1)).toFixed(2)) }))
}

/**
 * 持有人收益分布：由区间净值曲线推算，不使用固定占比。
 * 假设申购时点与当日涨跌相关（跌时申购更集中，涨时也有追高但更少）；
 * 每一批申购者的收益 = 期末净值 ÷ 申购日净值 − 1，再按收益区间聚合；
 * 平均持有天数 = 该档申购点到期末的交易日数加权平均。
 * 接入 lktc_fund_holder_bucket 后应替换为接口真值（届时含真实人数字段）。
 */
const BUCKET_RANGES: { label: string; min: number; max: number }[] = [
  { label: '<-20%', min: -Infinity, max: -0.2 },
  { label: '-20%~-10%', min: -0.2, max: -0.1 },
  { label: '-10%~0%', min: -0.1, max: 0 },
  { label: '0%~+10%', min: 0, max: 0.1 },
  { label: '+10%~+20%', min: 0.1, max: 0.2 },
  { label: '>+20%', min: 0.2, max: Infinity },
]

export function computeBuckets(points: PerfPoint[]): HolderBucket[] {
  const n = points.length
  if (n < 2) return []
  const end = points[n - 1].fund / 100
  const sums = BUCKET_RANGES.map(() => ({ weight: 0, days: 0 }))
  for (let i = 0; i < n - 1; i += 1) {
    const here = points[i].fund / 100
    const prev = i > 0 ? points[i - 1].fund / 100 : here
    const drop = Math.max(0, prev - here)
    const rise = Math.max(0, here - prev)
    const weight = 1 + drop * 400 + rise * 120
    const holderReturn = (1 + end) / (1 + here) - 1
    const index = BUCKET_RANGES.findIndex((range) => holderReturn >= range.min && holderReturn < range.max)
    if (index < 0) continue
    sums[index].weight += weight
    sums[index].days += weight * (n - 1 - i)
  }
  const total = sums.reduce((acc, item) => acc + item.weight, 0) || 1
  return BUCKET_RANGES.map((range, index) => {
    const { weight, days } = sums[index]
    const avgHoldDays = weight > 0 ? Math.round(days / weight) : 0
    return {
      rangeLabel: range.label,
      holderPct: Number((weight / total).toFixed(4)),
      avgHoldDays,
      avgTradeFreq: Number((1 + avgHoldDays / 240).toFixed(2)),
    }
  })
}

const cache = new Map<string, FundDossier>()

export function fundDossier(fund: Fund): FundDossier {
  const hit = cache.get(fund.code)
  if (hit) return hit

  const seed = mulberry32(
    fund.code.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 977 + 31,
  )
  const theme = STOCKS[fund.theme] ?? STOCKS.宽基
  const trackable = fund.category === '指数型' || fund.category === 'QDII'

  // 区间目标收益：由产品波动率与种子决定，短债天然平缓、行业主题天然剧烈
  const base = { 债券型: 0.045, 商品型: 0.11, QDII: 0.16, 混合型: 0.18, 指数型: 0.14 }[fund.category] ?? 0.12
  const targets: Record<PeriodKey, number> = {
    oneMonth: Number(((seed() - 0.42) * 9).toFixed(2)),
    threeMonth: Number(((seed() - 0.4) * base * 34).toFixed(2)),
    sixMonth: Number(((seed() - 0.38) * base * 62).toFixed(2)),
    oneYear: Number(((seed() - 0.36) * base * 100).toFixed(2)),
    threeYear: Number(((seed() - 0.3) * base * 220).toFixed(2)),
  }

  // 长区间收益必须与 1 年同向且幅度更大，否则会出现「近 1 年 +6%、近 3 年 −1%」的失真
  targets.threeYear = Number((targets.oneYear * (1.9 + (seed() - 0.5) * 0.5)).toFixed(2))

  const perf = {} as Record<PeriodKey, PerfPoint[]>
  for (const period of PERIODS) {
    const dates = backDays(period.days)
    const vol = Math.max(0.14, fund.vol * 100 * 1.15)
    const fundLine = path(seed, period.days, targets[period.key], vol, dates)
    // 指数基金贴着跟踪指数走（跟踪误差 0.6%~1.8%），主动基金才有明显偏离
    const trackGap = trackable ? targets[period.key] * 0.012 : targets[period.key] * 0.16
    const trackLine = path(seed, period.days, targets[period.key] - trackGap, vol * 0.95, dates)
    const peerLine = path(seed, period.days, targets[period.key] * 0.42 - 0.6, vol * 0.75, dates)
    const hsLine = path(seed, period.days, targets[period.key] * 0.3 - 1.4, vol * 0.85, dates)
    perf[period.key] = dates.map((date, i) => ({
      date,
      fund: fundLine[i].value,
      track: trackLine[i].value,
      peer: peerLine[i].value,
      hs300: hsLine[i].value,
    }))
  }

  // 回撤必须从净值推导（曲线是累计收益 %，先还原净值 = 1 + 收益/100）
  const year = perf.oneYear
  let peakNav = 1 + year[0].fund / 100
  let peakDate = year[0].date
  let worst = { pct: 0, from: year[0].date, to: year[0].date }
  const drawdown: DrawdownPoint[] = year.map(point => {
    const nav = 1 + point.fund / 100
    if (nav > peakNav) {
      peakNav = nav
      peakDate = point.date
    }
    const dd = (nav / peakNav - 1) * 100
    if (dd < worst.pct) worst = { pct: dd, from: peakDate, to: point.date }
    return { date: point.date, dd: Number(dd.toFixed(2)) }
  })

  // 同类排名：由「本基金收益 ÷ 同类平均」决定分位，分位越靠前名次越前
  const rankCounts: Record<PeriodKey, number> = {
    oneMonth: 3215,
    threeMonth: 3035,
    sixMonth: 2796,
    oneYear: 2492,
    threeYear: 1356,
  }
  // 蚂蚁财富口径共 10 个区间：主区间取 targets，其余由已有收益派生，保证热力表恒为十格
  const derived = {
    lastWeek: Number(((seed() - 0.5) * 4).toFixed(2)),
    thisYear: Number((targets.oneYear * 0.86).toFixed(2)),
    yield2Year: Number((targets.oneYear * (1.55 + (seed() - 0.5) * 0.3)).toFixed(2)),
    yield5Year: Number((targets.oneYear * (2.6 + (seed() - 0.5) * 0.6)).toFixed(2)),
  }
  const rankSpecs: { key: RankKey; label: string; ret: number; count: number }[] = [
    { key: 'lastWeek', label: '近 1 周', ret: derived.lastWeek, count: 3272 },
    { key: 'oneMonth', label: '近 1 月', ret: targets.oneMonth, count: rankCounts.oneMonth },
    { key: 'threeMonth', label: '近 3 月', ret: targets.threeMonth, count: rankCounts.threeMonth },
    { key: 'sixMonth', label: '近 6 月', ret: targets.sixMonth, count: rankCounts.sixMonth },
    { key: 'oneYear', label: '近 1 年', ret: targets.oneYear, count: rankCounts.oneYear },
    { key: 'yield2Year', label: '近 2 年', ret: derived.yield2Year, count: 1820 },
    { key: 'threeYear', label: '近 3 年', ret: targets.threeYear, count: rankCounts.threeYear },
    { key: 'yield5Year', label: '近 5 年', ret: derived.yield5Year, count: 855 },
    { key: 'thisYear', label: '今年来', ret: derived.thisYear, count: 2579 },
  ]
  const ranks: RankRow[] = rankSpecs.map(spec => {
    const ret = spec.ret
    const peerAvg = Number((ret * 0.42 - 0.6).toFixed(2))
    const spread = Math.max(2, Math.abs(peerAvg) * 0.8 + 6)
    const percentile = Math.min(0.99, Math.max(0.01, 0.5 - (ret - peerAvg) / (spread * 2.6)))
    const rankCount = spec.count
    const level: RankLevel =
      percentile <= 0.1 ? 'EXCELLENT' : percentile <= 0.3 ? 'GOOD' : percentile <= 0.6 ? 'MEDIUM' : 'BAD'
    return {
      key: spec.key,
      label: spec.label,
      returnPct: ret,
      peerAvgPct: peerAvg,
      rankNo: Math.max(1, Math.round(rankCount * percentile)),
      rankCount,
      level,
    }
  })
  // 成立以来要覆盖全部持有期，必然比近 5 年更长且同向
  const since = Number((derived.yield5Year * (1.15 + seed() * 0.3)).toFixed(2))
  ranks.push({
    key: 'sinceEstablishment',
    label: '成立以来',
    returnPct: since,
    peerAvgPct: Number((since * 0.3 - 2).toFixed(2)),
    rankNo: null,
    rankCount: null,
    level: null,
  })

  // 规模：按产品当前规模回推 4 个季末，变动额与原文口径一致
  const quarterly = [0.72, 0.86, 0.94, 1].map((ratio, index) => {
    const sizeYuan = Math.round(fund.aum * ratio)
    const prev = index === 0 ? sizeYuan * 1.18 : Math.round(fund.aum * [0.72, 0.86, 0.94, 1][index - 1])
    return {
      reportDate: ['2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30'][index],
      sizeYuan,
      changeYuan: sizeYuan - prev,
    }
  })

  const totalWeight = fund.category === '债券型' ? 42 : 58
  const holdings: TopHolding[] = theme.map(([stockName, stockCode, industry], index) => {
    const weight = (totalWeight / theme.length) * (1.42 - index * 0.09)
    const change = Number(((seed() - 0.45) * 2.6).toFixed(2))
    return {
      rankNo: index + 1,
      stockName,
      stockCode,
      weightPct: Number(weight.toFixed(2)),
      quarterChangePct: index < 10 ? change : null,
      industry,
    }
  })

  const institutionPct = Number((18 + seed() * 58).toFixed(2))
  const investor: InvestorStructure = {
    holderDate: '2026-06-30',
    personalPct: Number((100 - institutionPct).toFixed(2)),
    institutionPct,
    sharesText: `${(fund.aum / 1e8 / 1.06).toFixed(2)} 亿份`,
  }

  // 持有人收益分布由曲线推算，不再使用固定占比
  const buckets = computeBuckets(perf.oneYear)

  const dossier: FundDossier = {
    identity: {
      code: fund.code,
      shortName: fund.name,
      // 示例基金没有真实归属，统一挂到库内真实公司名下，避免出现虚构主体
      companyName: '广发基金',
      fundType: fund.category,
      riskLevel: fund.category === '债券型' ? '中低风险' : fund.category === '商品型' ? '中风险' : '中高风险',
      estabDate: fund.inception,
      managers: fund.manager,
      benchmark: `${fund.theme}指数收益率 × 95% + 银行活期存款利率 × 5%`,
      managementFeePct: fund.category === '债券型' ? 0.3 : 0.5,
      custodyFeePct: 0.1,
      assetSizeYuan: fund.aum,
      sizeDate: '2026-09-30',
    },
    perf,
    drawdown,
    maxDrawdown: {
      pct: Number(worst.pct.toFixed(2)),
      from: worst.from,
      to: worst.to,
    },
    ranks,
    scale: quarterly,
    holdings,
    investor,
    buckets,
    available: { perf: true, sameIndex: true, ranks: true, scale: true, investor: true, holdings: true },
    meta: { anchor: END_DATE, coverageKnown: true, source: 'demo' },
  }

  cache.set(fund.code, dossier)
  return dossier
}

/** 真采基金的区间标签（蚂蚁财富口径的 10 个区间） */
const REAL_RANK_LABEL: Record<string, string> = {
  lastWeek: '近 1 周',
  lastMonth: '近 1 月',
  lastQuarter: '近 3 月',
  lastHalfYear: '近 6 月',
  lastYear: '近 1 年',
  yield2Year: '近 2 年',
  yield3Year: '近 3 年',
  yield5Year: '近 5 年',
  thisYear: '今年来',
  sinceEstablishment: '成立以来',
}

/** 蚂蚁财富的 period_key 与示例数据的 PeriodKey 不是同一套命名，统一收口成页面用的 key */
const RANK_KEY_CANON: Record<string, RankKey> = {
  lastWeek: 'lastWeek',
  lastMonth: 'oneMonth',
  lastQuarter: 'threeMonth',
  lastHalfYear: 'sixMonth',
  lastYear: 'oneYear',
  yield2Year: 'yield2Year',
  yield3Year: 'threeYear',
  yield5Year: 'yield5Year',
  thisYear: 'thisYear',
  sinceEstablishment: 'sinceEstablishment',
}

/** 真采窗口只有 1 年，子区间从窗口内切出并把首日归零 */
function sliceRealCurve(real: RealFund, days: number): PerfPoint[] {
  const n = realDates.length
  const start = Math.max(0, n - days)
  const base = {
    fund: real.curve.fund[start],
    peer: real.curve.peer[start],
    track: real.curve.track?.[start] ?? 0,
    hs300: realHs300[start],
  }
  const out: PerfPoint[] = []
  for (let i = start; i < n; i += 1) {
    out.push({
      date: realDates[i],
      // 库里 y_value 是小数（0.2014 = 20.14%），统一换算成百分比
      fund: Number(((real.curve.fund[i] - base.fund) * 100).toFixed(4)),
      track: real.curve.track ? Number(((real.curve.track[i] - base.track) * 100).toFixed(4)) : 0,
      peer: Number(((real.curve.peer[i] - base.peer) * 100).toFixed(4)),
      hs300: Number(((realHs300[i] - base.hs300) * 100).toFixed(4)),
    })
  }
  return out
}

const realCache = new Map<string, FundDossier>()

export function realDossier(real: RealFund): FundDossier {
  const hit = realCache.get(real.code)
  if (hit) return hit

  const perf = {
    oneMonth: sliceRealCurve(real, 22),
    threeMonth: sliceRealCurve(real, 63),
    sixMonth: sliceRealCurve(real, 126),
    oneYear: sliceRealCurve(real, realDates.length),
    // 采集器只滚动 1 年窗口，3 年区间暂不可得（页面对真采基金隐藏该区间）
    threeYear: sliceRealCurve(real, realDates.length),
  } as Record<PeriodKey, PerfPoint[]>

  const drawdown: DrawdownPoint[] = []
  let peak = -Infinity
  let peakDate = ''
  let worst = { pct: 0, from: '', to: '' }
  for (const point of perf.oneYear) {
    const nav = 1 + point.fund / 100
    if (nav >= peak) {
      peak = nav
      peakDate = point.date
      drawdown.push({ date: point.date, dd: 0 })
      continue
    }
    const dd = (nav / peak - 1) * 100
    drawdown.push({ date: point.date, dd: Number(dd.toFixed(2)) })
    // 回撤区间从「本轮最高点」算起，而不是更早的任意起点
    if (dd < worst.pct) worst = { pct: dd, from: peakDate, to: point.date }
  }

  const ranks: RankRow[] = real.ranks.map((row) => ({
    key: RANK_KEY_CANON[row.key] ?? row.key,
    label: REAL_RANK_LABEL[row.key] ?? row.key,
    returnPct: row.returnPct,
    peerAvgPct: row.peerAvgPct,
    rankNo: row.rankNo,
    rankCount: row.rankCount,
    level: row.level,
  }))

  const dossier: FundDossier = {
    identity: {
      code: real.code,
      shortName: real.name,
      companyName: real.company,
      fundType: real.type,
      riskLevel: `R${real.riskLevel}`,
      estabDate: real.established,
      managers: real.managers,
      benchmark: real.benchmark,
      managementFeePct: real.fee.manage,
      custodyFeePct: real.fee.custody,
      assetSizeYuan: real.aumYuan,
      sizeDate: real.aumDate,
    },
    perf,
    drawdown,
    maxDrawdown: { pct: Number(worst.pct.toFixed(2)), from: worst.from, to: worst.to },
    ranks,
    scale: real.scale,
    holdings: real.holdings.map((row) => ({
      rankNo: row.rankNo,
      stockName: row.name,
      stockCode: row.code,
      weightPct: row.weightPct,
      quarterChangePct: null,
      industry: null,
    })),
    investor: {
      holderDate: real.investor.holderDate,
      personalPct: real.investor.personalPct,
      institutionPct: real.investor.institutionPct,
      sharesText: '—',
    },
    buckets: computeBuckets(perf.oneYear),
    available: { perf: true, sameIndex: true, ranks: true, scale: true, investor: true, holdings: true },
    meta: { anchor: realDates[realDates.length - 1], coverageKnown: true, source: 'real' },
  }

  realCache.set(real.code, dossier)
  return dossier
}

/**
 * 017811：净值、达人与操作是真采的，同类排名、规模、重仓、持有人结构都还没有采集。
 * 这里只把能算的算出来（业绩、回撤、持有人收益分布），不能算的整块不渲染。
 */
let kolCache: FundDossier | null = null

function kolDossier(): FundDossier {
  if (kolCache) return kolCache

  const dates = kolNav.map(point => point.date)
  const base = kolNav[0]!.nav
  const ladders = dates.map((date, index) => ({
    date,
    value: Number(((kolNav[index]!.nav / base - 1) * 100).toFixed(4)),
  }))

  const perf = {} as Record<PeriodKey, PerfPoint[]>
  for (const period of PERIODS) {
    const window = period.days >= dates.length ? ladders : ladders.slice(-period.days)
    const start = window[0]!.value
    perf[period.key] = window.map(point => ({
      date: point.date,
      fund: Number((point.value - start).toFixed(4)),
      track: null,
      peer: null,
      hs300: null,
    }))
  }

  let peakNav = kolNav[0]!.nav
  let peakDate = dates[0]!
  let worst = { pct: 0, from: dates[0]!, to: dates[0]! }
  const drawdown: DrawdownPoint[] = kolNav.map(point => {
    if (point.nav > peakNav) {
      peakNav = point.nav
      peakDate = point.date
    }
    const dd = (point.nav / peakNav - 1) * 100
    if (dd < worst.pct) worst = { pct: dd, from: peakDate, to: point.date }
    return { date: point.date, dd: Number(dd.toFixed(2)) }
  })

  kolCache = {
    identity: {
      code: KOL_REAL_META.code,
      shortName: KOL_REAL_META.name,
      companyName: KOL_REAL_META.company,
      fundType: KOL_REAL_META.category,
      riskLevel: `R${KOL_REAL_META.riskLevel}`,
      estabDate: KOL_REAL_META.inception,
      managers: KOL_REAL_META.manager,
      benchmark: KOL_REAL_META.benchmark,
      managementFeePct: Number.NaN,
      custodyFeePct: Number.NaN,
      assetSizeYuan: KOL_REAL_META.aum,
      sizeDate: KOL_REAL_META.collectedAt,
    },
    perf,
    drawdown,
    maxDrawdown: { pct: Number(worst.pct.toFixed(2)), from: worst.from, to: worst.to },
    ranks: [],
    scale: [],
    holdings: [],
    investor: { holderDate: '', personalPct: Number.NaN, institutionPct: Number.NaN, sharesText: '—' },
    buckets: computeBuckets(perf.oneYear),
    available: { perf: true, sameIndex: false, ranks: false, scale: false, investor: false, holdings: false },
    meta: { anchor: dates[dates.length - 1]!, coverageKnown: true, source: 'kol' },
  }
  return kolCache
}

/** 本司产品：档案取 lktc_fund_master 真值；净值只有 008987 有，其余一律留空（未采集） */
const houseCache = new Map<string, FundDossier>()
function houseDossier(code: string): FundDossier {
  const cached = houseCache.get(code)
  if (cached) return cached
  const meta = HOUSE_FUNDS.find(item => item.code === code)!
  const nav = houseNavOf(code)
  const dates = nav.map(point => point.date)
  const base = nav[0]?.nav ?? 0
  const ladders = nav.map((point, index) => ({ date: point.date, value: Number(((nav[index]!.nav / base - 1) * 100).toFixed(4)) }))

  const perf = {} as Record<PeriodKey, PerfPoint[]>
  for (const period of PERIODS) {
    const window = period.days >= ladders.length ? ladders : ladders.slice(-period.days)
    const start = window[0]?.value ?? 0
    perf[period.key] = window.map(point => ({
      date: point.date,
      fund: Number((point.value - start).toFixed(4)),
      track: null,
      peer: null,
      hs300: null,
    }))
  }

  let peakNav = nav[0]?.nav ?? 0
  let peakDate = dates[0] ?? ''
  let worst = { pct: 0, from: peakDate, to: peakDate }
  const drawdown: DrawdownPoint[] = nav.map(point => {
    if (point.nav > peakNav) {
      peakNav = point.nav
      peakDate = point.date
    }
    const dd = peakNav > 0 ? (point.nav / peakNav - 1) * 100 : 0
    if (dd < worst.pct) worst = { pct: dd, from: peakDate, to: point.date }
    return { date: point.date, dd: Number(dd.toFixed(2)) }
  })
  const hasPerf = nav.length > 1

  const dossier: FundDossier = {
    identity: {
      code: meta.code,
      shortName: meta.name,
      companyName: HOUSE_COMPANY,
      fundType: meta.fundType,
      riskLevel: `R${meta.riskLevel}`,
      estabDate: meta.estabDate,
      managers: meta.managers,
      benchmark: '',
      managementFeePct: meta.managementFeePct ?? Number.NaN,
      custodyFeePct: meta.custodyFeePct ?? Number.NaN,
      assetSizeYuan: meta.aumYi * 1e8,
      sizeDate: '2026-09-30',
    },
    perf,
    drawdown,
    maxDrawdown: { pct: Number(worst.pct.toFixed(2)), from: worst.from, to: worst.to },
    ranks: [],
    scale: [],
    holdings: [],
    investor: { holderDate: '', personalPct: Number.NaN, institutionPct: Number.NaN, sharesText: '—' },
    buckets: hasPerf ? computeBuckets(perf.oneYear) : [],
    available: { perf: hasPerf, sameIndex: false, ranks: false, scale: false, investor: false, holdings: false },
    meta: { anchor: dates[dates.length - 1] ?? END_DATE, coverageKnown: true, source: 'house' },
  }
  houseCache.set(code, dossier)
  return dossier
}

/** 同业列表和详情使用同一条档案，缺少净值时不生成曲线。 */
function peerDossier(code: string): FundDossier | undefined {
  const entry = resolveFund(code)
  if (entry?.source !== 'peer') return undefined
  const { fund, owner, rankNo, rankCount, return1y } = entry
  return {
    identity: {
      code: fund.shareCode, shortName: fund.name, companyName: owner, fundType: fund.category,
      riskLevel: '', estabDate: '', managers: '', benchmark: '', assetSizeYuan: fund.aum, sizeDate: '',
      managementFeePct: Number.NaN, custodyFeePct: Number.NaN,
    },
    perf: { oneMonth: [], threeMonth: [], sixMonth: [], oneYear: [], threeYear: [] },
    drawdown: [],
    maxDrawdown: { pct: 0, from: '', to: '' },
    ranks: return1y == null ? [] : [
      { key: 'oneYear', label: '近 1 年', returnPct: return1y, peerAvgPct: Number.NaN, rankNo, rankCount, level: null },
    ],
    scale: [], holdings: [],
    investor: { holderDate: '', personalPct: Number.NaN, institutionPct: Number.NaN, sharesText: '—' },
    buckets: [],
    available: { perf: false, sameIndex: true, ranks: false, scale: false, investor: false, holdings: false },
    meta: { anchor: END_DATE, coverageKnown: false, source: 'peer' },
  }
}

/** 页面入口：真采代码走真值，其余走示例 */
export function fundDossierByCode(code?: string): FundDossier | undefined {
  if (!code) return undefined
  if (isHouseFund(code)) return houseDossier(code)
  if (code === KOL_REAL_CODE) return kolDossier()
  if (isRealFund(code)) return realDossier(realFunds[code])
  const fund = findFund(code)
  return fund ? fundDossier(fund) : peerDossier(code)
}

export function findFund(code?: string) {
  return funds.find(item => item.code === code)
}

export { mulberry32 }
