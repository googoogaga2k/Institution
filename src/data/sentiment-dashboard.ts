/**
 * 机构端舆情中台的视图数据契约。
 *
 * 页面结构按《基金舆情监测-公司舆情总览 v1.0》原型还原。当前数据为 mock，
 * 数值按真实业务量级填充；后端接口就绪后替换 sentimentDashboardApi 的实现即可，
 * 组件只依赖这里的类型，不需要改动。
 */

export type DeltaTone = 'up' | 'down' | 'flat'

export type Kpi = {
  label: string
  value: string
  unit?: string
  delta?: string
  deltaTone?: DeltaTone
  foot: string
  footChips?: { label: string; tone: 'neg' | 'warn' | 'pos' | 'brand' | 'plain' }[]
  danger?: boolean
  alarm?: boolean
}

export type Tone = 'positive' | 'neutral' | 'negative'

export type TrendSeries = { key: Tone; label: string; points: number[] }

export type TrendChart = {
  xLabels: string[]
  yTicks: number[]
  series: TrendSeries[]
  events: { at: number; label: string }[]
}

export type AlertLevel = 'P0' | 'P1' | 'P2'

export type SentimentAlert = {
  level: AlertLevel
  title: string
  tags: { label: string; tone: 'neg' | 'warn' | 'pos' | 'brand' | 'plain' }[]
  relation: string
  count: string
  change: string
  changeTone: 'neg' | 'warn'
  actions: { label: string; primary?: boolean }[]
}

export type EntryCard = {
  key: string
  name: string
  tag: string
  desc: string
  value: string
  unit: string
  sub: string
  bars: { width: number; color: string }[]
  foot: string
  footTone?: 'neg' | 'warn'
  tone: 'brand' | 'teal' | 'warn' | 'violet'
}

export type ProductTop = {
  rank: number
  name: string
  code: string
  volume: string
  negativeRate: string
  status: '正常' | '需压制' | '陪伴中'
  bars: { width: number; color: string }[]
}

export type SectorTemp = {
  name: string
  heat: number
  long: number
  short: number
  level: 'hot' | 'normal' | 'cold'
}

export type CreatorMove = {
  name: string
  initial: string
  platform: string
  fans: string
  mark: '实盘' | '观点'
  direction: '看多' | '看空' | '中性'
  focus: string
  op: string
  opTone?: 'buy' | 'sell'
  opValue?: string
  extra: string
}

export type FeedRow = {
  time: string
  platform: string
  account: string
  level: string
  content: { text: string; mark?: 'neg' | 'pos' }[]
  tone: '正面' | '负面' | '中性' | '中性偏正'
  target: string
  action: string
  danger?: boolean
}

export type OverviewDashboard = {
  company: { name: string; platforms: number; updatedAt: string }
  aiBrief: {
    title: string
    meta: string
    body: { text: string; tone?: 'neg' | 'pos' | 'brand' }[]
  }
  kpis: Kpi[]
  trend: TrendChart
  health: {
    score: number
    positive: number
    neutral: number
    negative: number
    positivePct: number
    neutralPct: number
    negativePct: number
    baseline: number
    delta: string
  }
  platforms: { name: string; share: number; color: string }[]
  alerts: SentimentAlert[]
  alertCounts: { pending: number; processing: number; closed: number }
  entries: EntryCard[]
  topProducts: ProductTop[]
  sectorTemps: SectorTemp[]
  creatorMoves: CreatorMove[]
  feed: FeedRow[]
  sources: string[]
}

export type ProductRow = {
  name: string
  code: string
  type: string
  scale: string
  volume: string
  positive: number
  neutral: number
  negative: number
  negativeRate: string
  change: string
  changeDir: 'up' | 'down' | 'flat'
  status: '正常' | '需压制' | '陪伴中'
}

export type ProductDiagnosis = {
  name: string
  code: string
  type: string
  status: '正常' | '需压制' | '陪伴中'
  metrics: { label: string; value: string; tone?: 'neg' | 'pos' }[]
  navPoints: number[]
  negativePoints: number[]
  insight: string
  issues: { name: string; pct: number }[]
  quotes: { platform: string; meta: string; text: string }[]
  aiSuggestion: string
}

export type ProductDashboard = {
  kpis: Kpi[]
  filters: { label: string; count: number }[]
  rows: ProductRow[]
  diagnosis: ProductDiagnosis
  matrix: { platforms: string[]; rows: { name: string; values: number[] }[] }
  materials: { title: string; chips: { label: string; tone: 'plain' | 'pos' | 'warn' }[]; state: '已生成' | '待审核' | '未开始' }[]
}

export type Quadrant = {
  key: 'green' | 'red' | 'blue' | 'gray'
  title: string
  sub: string
  items: { name: string; heat: number }[]
}

export type Opportunity = {
  title: string
  platform: string
  author: string
  stats: string
  tone: '正面' | '中性' | '负面'
  angle: string
  match: string
}

export type SectorDashboard = {
  kpis: Kpi[]
  quadrants: Quadrant[]
  insights: { key: string; text: string }[]
  sectors: SectorTemp[]
  opportunities: Opportunity[]
}

export type KolRow = {
  name: string
  initial: string
  platform: string
  fans: string
  mark: '实盘' | '观点'
  direction: '看多' | '看空' | '中性'
  focus: string
  position: string
  change: string
  changeTone?: 'buy' | 'sell'
  updatedAt: string
}

export type KolDiagnosis = {
  name: string
  platform: string
  mark: '实盘' | '观点'
  metrics: { label: string; value: string }[]
  directions: { label: string; tone: 'pos' | 'neg' | 'plain' }[]
  timeline: { date: string; text: string }[]
  trades: { date: string; fund: string; action: string; amount: string }[]
}

export type KolDashboard = {
  kpis: Kpi[]
  filters: { label: string; count: number }[]
  rows: KolRow[]
  diagnosis: KolDiagnosis
  matrix: { cols: string[]; rows: { name: string; values: number[] }[] }
  flows: { time: string; name: string; platform: string; fund: string; action: string; amount: string }[]
  opinions: { time: string; name: string; platform: string; summary: string; sector: string; direction: '看多' | '看空' | '中性'; influence: string }[]
}

const GREEN = 'var(--positive)'
const RED = 'var(--destructive)'
const GRAY = 'color-mix(in oklab, var(--muted-foreground) 42%, transparent)'
const ORANGE = 'var(--pending-foreground)'

export const overviewDashboard: OverviewDashboard = {
  company: { name: '华宸基金', platforms: 12, updatedAt: '19:48:32' },
  aiBrief: {
    title: '今日舆情研判 · 19:48 更新',
    meta: '基于 12,846 条原始声量与 286 个语义聚类',
    body: [
      { text: '整体声量环比 ' },
      { text: '+18.6%', tone: 'pos' },
      { text: '，正面占比回升至 58%，主要驱动为三季报持仓解读与半导体板块走强带动的组合讨论。风险集中在' },
      { text: '「华宸医疗保健净值腰斩、基金经理离职」不实信息', tone: 'neg' },
      { text: '，近 2 小时在抖音、小红书由 12 个账号矩阵式扩散，已具备跨平台传染特征，建议 ' },
      { text: '2 小时内', tone: 'neg' },
      { text: '发布澄清并同步举报。机会面上，' },
      { text: 'CPO / 光模块', tone: 'brand' },
      { text: ' 赛道情绪升至年内高位，6 位百万级达人转向看多，可作为软营销内容切入点。' },
    ],
  },
  kpis: [
    { label: '全网声量', value: '12,846', unit: '条', delta: '+18.6%', deltaTone: 'up', foot: '较昨日 +2,014 条' },
    { label: '舆情健康度', value: '72.4', unit: '分', delta: '+3.1', deltaTone: 'down', foot: '正面 58% · 负面 11%' },
    { label: '负面声量', value: '1,412', unit: '条', delta: '+2.3pt', deltaTone: 'up', foot: '占比 11.0%', danger: true },
    {
      label: '高风险预警', value: '3', unit: '条待处置', danger: true, alarm: true, foot: '待确认与处置中',
      footChips: [{ label: 'P0 · 1', tone: 'neg' }, { label: 'P1 · 2', tone: 'warn' }],
    },
  ],
  trend: {
    xLabels: ['11-20', '11-21', '11-22', '11-23', '11-24', '11-25', '11-26'],
    yTicks: [1600, 1200, 800, 400, 0],
    series: [
      { key: 'positive', label: '正面', points: [820, 840, 905, 918, 860, 1010, 1180] },
      { key: 'neutral', label: '中性', points: [480, 486, 500, 505, 496, 520, 548] },
      { key: 'negative', label: '负面', points: [180, 182, 186, 188, 184, 196, 210] },
    ],
    events: [
      { at: 4, label: '三季报持仓变动引讨论' },
      { at: 6, label: '医疗保健不实信息扩散' },
    ],
  },
  health: {
    score: 72.4,
    positive: 7451,
    neutral: 3983,
    negative: 1412,
    positivePct: 58,
    neutralPct: 31,
    negativePct: 11,
    baseline: 60,
    delta: '较昨日 正面 +3.2pt · 负面 +2.3pt',
  },
  platforms: [
    { name: '抖音', share: 24, color: '#2B5AE8' },
    { name: '小红书', share: 19, color: '#4A74EE' },
    { name: '雪球', share: 14, color: '#6C8FF3' },
    { name: '蚂蚁财富', share: 13, color: '#88A6F6' },
    { name: '天天基金', share: 11, color: '#A2BAF8' },
    { name: '微博', share: 8, color: '#BBCDFA' },
    { name: '公众号', share: 6, color: '#D0DDFC' },
    { name: '其他', share: 5, color: '#DFE8FD' },
  ],
  alerts: [
    {
      level: 'P0',
      title: '「华宸医疗保健净值腰斩、基金经理已离职」不实信息在抖音 / 小红书多账号矩阵式扩散',
      tags: [{ label: '谣言 / 不实信息', tone: 'neg' }, { label: '抖音 12 个账号', tone: 'plain' }, { label: '小红书 37 篇笔记', tone: 'plain' }],
      relation: '关联：华宸医疗保健A（004321）· 医药板块 · 已派单 王敏 / 品牌部',
      count: '1,240',
      change: '2h 内 +340%',
      changeTone: 'neg',
      actions: [{ label: '研判' }, { label: '立即处置', primary: true }],
    },
    {
      level: 'P1',
      title: '三季报重仓股调整被解读为「风格漂移」，雪球长帖持续发酵并获 3 位大 V 转发',
      tags: [{ label: '投资争议', tone: 'warn' }, { label: '雪球 主帖 + 218 跟帖', tone: 'plain' }, { label: '已触发陪伴话术', tone: 'pos' }],
      relation: '关联：华宸半导体精选A（012345）· 半导体',
      count: '386',
      change: '6h 内 +85%',
      changeTone: 'neg',
      actions: [{ label: '分派' }, { label: '投研解读', primary: true }],
    },
    {
      level: 'P2',
      title: '蚂蚁财富社区多位用户集中反馈客服响应慢、赎回确认延迟，涉申赎体验',
      tags: [{ label: '服务体验', tone: 'plain' }, { label: '蚂蚁财富 42 条', tone: 'plain' }, { label: '天天基金 18 条', tone: 'plain' }],
      relation: '关联：渠道服务 · 运营中台',
      count: '142',
      change: '24h +22%',
      changeTone: 'warn',
      actions: [{ label: '观察' }, { label: '派单' }],
    },
  ],
  alertCounts: { pending: 3, processing: 4, closed: 12 },
  entries: [
    {
      key: 'brand', name: '品牌与公司', tag: '5 维度', tone: 'brand',
      desc: '品牌口碑 / 高管 / 投研团队 / 渠道服务 / 合规风控',
      value: '8,462', unit: '条声量', sub: '负面占比 9.1%',
      bars: [{ width: 62, color: GREEN }, { width: 29, color: GRAY }, { width: 9, color: RED }],
      foot: '近 7 日 ▲ 14.2%', footTone: 'neg',
    },
    {
      key: 'product', name: '基金产品舆情', tag: '48 只', tone: 'teal',
      desc: '单产品讨论区 / 净值评价 / 持有人情绪 / 陪伴素材',
      value: '2,846', unit: '条声量', sub: '负面占比 9.8%',
      bars: [{ width: 59, color: GREEN }, { width: 31, color: GRAY }, { width: 10, color: RED }],
      foot: '3 只需压制 · 2 只转负', footTone: 'neg',
    },
    {
      key: 'sector', name: '板块赛道舆情', tag: '12 赛道', tone: 'warn',
      desc: '全市场赛道情绪 / 声量热度 / 软营销选题池',
      value: '5,382', unit: '条声量', sub: '最热：半导体 92℃',
      bars: [{ width: 71, color: ORANGE }, { width: 18, color: GRAY }, { width: 11, color: '#7FA8D8' }],
      foot: '可植入选题 28 条', footTone: 'warn',
    },
    {
      key: 'creator', name: '达人观点舆情', tag: '326 位', tone: 'violet',
      desc: '多空观点识别 / 看好方向 / 实盘大额操作追踪',
      value: '189', unit: '条新增观点', sub: '24h · 126 位发声',
      bars: [{ width: 54, color: ORANGE }, { width: 25, color: GRAY }, { width: 21, color: '#64748B' }],
      foot: '看多 102 · 看空 40 · 大额操作 17 笔',
    },
  ],
  topProducts: [
    { rank: 1, name: '华宸半导体精选A', code: '012345', volume: '2,140', negativeRate: '8.2', status: '正常', bars: [{ width: 71, color: GREEN }, { width: 20.8, color: GRAY }, { width: 8.2, color: RED }] },
    { rank: 2, name: '华宸医疗保健A', code: '004321', volume: '1,860', negativeRate: '34.6', status: '需压制', bars: [{ width: 41, color: GREEN }, { width: 24.4, color: GRAY }, { width: 34.6, color: RED }] },
    { rank: 3, name: '华宸创新药ETF联接C', code: '017890', volume: '980', negativeRate: '15.1', status: '陪伴中', bars: [{ width: 52, color: GREEN }, { width: 32.9, color: GRAY }, { width: 15.1, color: RED }] },
    { rank: 4, name: '华宸AI算力混合A', code: '015678', volume: '742', negativeRate: '11.4', status: '正常', bars: [{ width: 59, color: GREEN }, { width: 29.6, color: GRAY }, { width: 11.4, color: RED }] },
    { rank: 5, name: '华宸红利低波ETF', code: '021234', volume: '386', negativeRate: '6.8', status: '正常', bars: [{ width: 63, color: GREEN }, { width: 30.2, color: GRAY }, { width: 6.8, color: RED }] },
  ],
  sectorTemps: [
    { name: '半导体', heat: 92, long: 68, short: 12, level: 'hot' },
    { name: 'CPO 光模块', heat: 88, long: 71, short: 9, level: 'hot' },
    { name: 'AI 算力', heat: 81, long: 62, short: 18, level: 'normal' },
    { name: '创新药', heat: 64, long: 34, short: 38, level: 'normal' },
    { name: '黄金', heat: 55, long: 41, short: 22, level: 'normal' },
    { name: '军工', heat: 47, long: 30, short: 24, level: 'normal' },
    { name: '红利低波', heat: 38, long: 18, short: 33, level: 'cold' },
  ],
  creatorMoves: [
    { name: '半导体老张', initial: '张', platform: '蚂蚁财富', fans: '38.2万', mark: '实盘', direction: '看多', focus: '半导体 · CPO 光模块', op: '今日加仓', opTone: 'buy', opValue: '+12.6万', extra: '实盘 126.4万' },
    { name: '理财不二酱', initial: '酱', platform: '小红书', fans: '86.4万', mark: '观点', direction: '看多', focus: '创新药 · 情绪修复', op: '无实盘 · 纯观点', extra: '笔记 3 篇' },
    { name: 'AI信徒Kevin', initial: 'K', platform: '抖音', fans: '42.1万', mark: '观点', direction: '看空', focus: 'AI 算力估值 · 提示回撤', op: '无实盘 · 纯观点', extra: '视频 1 条 · 8.9万播放' },
    { name: '韭菜的自我修养', initial: '韭', platform: '天天基金', fans: '52.7万', mark: '实盘', direction: '看空', focus: '红利低波 · 转向成长', op: '减仓', opTone: 'sell', opValue: '-8.2万', extra: '实盘 84.5万' },
    { name: '价值发现者', initial: '价', platform: '雪球', fans: '29.3万', mark: '实盘', direction: '中性', focus: '均衡配置 · 再平衡', op: '调仓 2 笔', extra: '实盘 46.1万' },
  ],
  feed: [
    { time: '19:46', platform: '蚂蚁财富', account: '半导体老张', level: 'S 级', content: [{ text: '今天又加了 3 万半导体，光模块这条线的订单能见度到明年 Q2，' }, { text: '回撤就是机会', mark: 'pos' }, { text: '，基金我选的是华宸半导体精选。' }], tone: '正面', target: '华宸半导体精选A', action: '跟进' },
    { time: '19:42', platform: '抖音', account: 'AI信徒Kevin', level: 'S 级', content: [{ text: '基金公司都在偷偷调仓，你们看到的净值是滞后的，' }, { text: 'AI 算力这波估值已经透支', mark: 'neg' }, { text: '，追高就是接盘。' }], tone: '负面', target: '华宸AI算力混合', action: '研判', danger: true },
    { time: '19:38', platform: '雪球', account: '价值发现者', level: 'A 级', content: [{ text: '三季报把消费换成半导体，这算风格漂移吗？读了一遍基金经理的四季报观点，逻辑是连贯的，' }, { text: '不必过度解读', mark: 'pos' }, { text: '。' }], tone: '中性偏正', target: '华宸半导体精选A', action: '跟进' },
    { time: '19:33', platform: '小红书', account: '理财不二酱', level: 'A 级', content: [{ text: '创新药这波是政策底 + 出海授权双击，我已经在场内了。' }, { text: '选基不如选方向', mark: 'pos' }, { text: '，先把赛道站对。' }], tone: '正面', target: '创新药板块', action: '收藏' },
    { time: '19:27', platform: '抖音', account: '财经小喇叭', level: '矩阵号', content: [{ text: '华宸医疗保健净值腰斩，基金经理已跑路', mark: 'neg' }, { text: '，手里有的赶紧走，别再补仓了！（同文案已在 12 个账号出现）' }], tone: '负面', target: 'P0 谣言事件', action: '处置', danger: true },
    { time: '19:21', platform: '证券时报', account: '证券时报·基金版', level: '官媒', content: [{ text: '公募三季报调仓路径浮现：科技成长获增配，医药生物持仓分化，头部公司主动权益规模回升。' }], tone: '正面', target: '行业 / 公司', action: '入库' },
    { time: '19:12', platform: '天天基金', account: '韭菜的自我修养', level: 'A 级', content: [{ text: '红利低波我减了 8 万，' }, { text: '防守了一年该换方向了', mark: 'neg' }, { text: '，现在拿着现金等回调，不着急。' }], tone: '负面', target: '华宸红利低波ETF', action: '跟进' },
  ],
  sources: ['蚂蚁财富社区', '天天基金', '京东金融', '腾讯理财通', '雪球', '抖音', '小红书', '微博', 'B 站', '微信公众号', '主流财经媒体', '监管披露'],
}

export const productDashboard: ProductDashboard = {
  kpis: [
    { label: '监测产品', value: '48', unit: '只', delta: '在售', deltaTone: 'flat', foot: '场外 36 · ETF 联接 12' },
    { label: '产品声量', value: '2,846', unit: '条', delta: '+18.2%', deltaTone: 'up', foot: '较昨日 +438 条' },
    { label: '需压制产品', value: '3', unit: '只', danger: true, alarm: true, foot: '负面率 > 30%' },
    { label: '需陪伴产品', value: '5', unit: '只', delta: '净值回撤', deltaTone: 'flat', foot: '近 30 日回撤 > 10% 且负面上升' },
    { label: '讨论区热帖', value: '186', unit: '条', delta: '+12.4%', deltaTone: 'up', foot: '垂类社区持仓用户发帖' },
  ],
  filters: [
    { label: '全部', count: 48 },
    { label: '需压制', count: 3 },
    { label: '陪伴中', count: 5 },
    { label: '正常', count: 40 },
    { label: 'ETF 联接', count: 12 },
    { label: '24h 有更新', count: 9 },
  ],
  rows: [
    { name: '华宸医疗保健A', code: '004321', type: '偏股混合', scale: '42.6 亿', volume: '1,860', positive: 41, neutral: 24, negative: 35, negativeRate: '34.6', change: '86', changeDir: 'up', status: '需压制' },
    { name: '华宸半导体精选A', code: '012345', type: '偏股混合', scale: '68.2 亿', volume: '2,140', positive: 71, neutral: 21, negative: 8, negativeRate: '8.2', change: '24', changeDir: 'up', status: '正常' },
    { name: '华宸创新药ETF联接C', code: '017890', type: '指数型', scale: '12.4 亿', volume: '980', positive: 52, neutral: 33, negative: 15, negativeRate: '15.1', change: '42', changeDir: 'up', status: '陪伴中' },
    { name: '华宸AI算力混合A', code: '015678', type: '偏股混合', scale: '26.8 亿', volume: '742', positive: 59, neutral: 30, negative: 11, negativeRate: '11.4', change: '18', changeDir: 'up', status: '正常' },
    { name: '华宸医药创新股票A', code: '001238', type: '股票型', scale: '8.6 亿', volume: '268', positive: 39, neutral: 28, negative: 33, negativeRate: '33.1', change: '64', changeDir: 'up', status: '需压制' },
    { name: '华宸消费升级混合A', code: '009812', type: '偏股混合', scale: '15.2 亿', volume: '312', positive: 48, neutral: 35, negative: 17, negativeRate: '17.2', change: '9', changeDir: 'up', status: '需压制' },
    { name: '华宸红利低波ETF', code: '021234', type: '指数型', scale: '31.5 亿', volume: '386', positive: 63, neutral: 30, negative: 7, negativeRate: '6.8', change: '12', changeDir: 'down', status: '正常' },
    { name: '华宸均衡配置C', code: '006721', type: '偏债混合', scale: '54.1 亿', volume: '154', positive: 66, neutral: 28, negative: 6, negativeRate: '6.1', change: '0', changeDir: 'flat', status: '正常' },
    { name: '华宸新能源车混合A', code: '013456', type: '偏股混合', scale: '11.2 亿', volume: '142', positive: 52, neutral: 33, negative: 15, negativeRate: '15.2', change: '6', changeDir: 'up', status: '陪伴中' },
    { name: '华宸科技先锋C', code: '019876', type: '偏股混合', scale: '9.4 亿', volume: '128', positive: 57, neutral: 30, negative: 13, negativeRate: '13.1', change: '11', changeDir: 'up', status: '正常' },
  ],
  diagnosis: {
    name: '华宸医疗保健A', code: '004321', type: '偏股混合', status: '需压制',
    metrics: [
      { label: '近 3 月净值', value: '-18.4%', tone: 'neg' },
      { label: '持有人', value: '18.2 万' },
      { label: '7 日负面', value: '386', tone: 'neg' },
    ],
    navPoints: [92, 90, 88, 86, 84, 82, 78, 74, 72, 70, 66, 62, 58, 54, 50, 46, 42, 40, 36, 34],
    negativePoints: [12, 14, 15, 16, 18, 20, 22, 26, 30, 36, 44, 56, 70, 86, 104, 124, 148, 172, 198, 228],
    insight: '净值持续下探的同时负面声量 6 倍增长，已形成「越跌越骂」的负反馈，属典型需干预形态。',
    issues: [
      { name: '「净值腰斩」传言', pct: 32 },
      { name: '基金经理离职传闻', pct: 24 },
      { name: '医药底部是否可补仓', pct: 21 },
      { name: '与同类产品业绩对比', pct: 14 },
      { name: '赎回确认时效', pct: 9 },
    ],
    quotes: [
      { platform: '蚂蚁财富', meta: '持仓 26.4 万 · 3.2 千赞', text: '拿了两年亏了 38%，客服只会说长期看好，到底还要不要割？' },
      { platform: '天天基金', meta: '持仓 8.1 万 · 1.6 千赞', text: '医药现在是历史底部区域，别在底部把筹码交出去，我还在加。' },
    ],
    aiSuggestion: '优先澄清「基金经理离职」不实信息（P0，已扩散 12 个账号）；同步上线陪伴内容《医药三年，我们在等什么》，投放蚂蚁财富 / 天天基金讨论区置顶。建议暂缓产品推广，避免负面叠加。',
  },
  matrix: {
    platforms: ['蚂蚁财富', '天天基金', '京东金融', '理财通', '雪球'],
    rows: [
      { name: '医疗保健A', values: [486, 372, 168, 96, 210] },
      { name: '半导体精选A', values: [512, 398, 84, 62, 268] },
      { name: '创新药ETF联接C', values: [268, 224, 42, 58, 126] },
      { name: 'AI算力混合A', values: [186, 142, 36, 28, 132] },
      { name: '红利低波ETF', values: [96, 78, 24, 18, 54] },
    ],
  },
  materials: [
    { title: '《医药三年，我们在等什么》— 长期陪伴长文', chips: [{ label: '匹配 医疗保健A', tone: 'plain' }, { label: '讨论区置顶', tone: 'plain' }], state: '已生成' },
    { title: '《净值波动十问十答》— 客诉应答口径', chips: [{ label: '匹配 医疗保健A', tone: 'plain' }, { label: '客服 + 社区', tone: 'plain' }], state: '已生成' },
    { title: '《基金经理四季报解读》— 3 分钟短视频脚本', chips: [{ label: '匹配 半导体精选A', tone: 'plain' }, { label: '抖音 / 视频号', tone: 'plain' }], state: '待审核' },
    { title: '《创新药出海，普通投资者怎么参与》— 科普图文', chips: [{ label: '匹配 创新药ETF联接', tone: 'plain' }, { label: '小红书', tone: 'plain' }], state: '未开始' },
  ],
}

export const sectorDashboard: SectorDashboard = {
  kpis: [
    { label: '监测赛道', value: '12', unit: '个', delta: '全市场', deltaTone: 'flat', foot: '我司覆盖 7 个' },
    { label: '赛道总声量', value: '5,382', unit: '条', delta: '+26.4%', deltaTone: 'up', foot: '24h · 环比显著升温' },
    { label: '最热赛道', value: '半导体', delta: '92℃', deltaTone: 'flat', foot: '看多 68% · 看空 12%' },
    { label: '多空分歧最大', value: '创新药', delta: '分歧', deltaTone: 'flat', foot: '看多 34% · 看空 38%' },
    { label: '可植入选题', value: '28', unit: '条', delta: '+6', deltaTone: 'up', foot: '高热内容 · 可自然承接' },
    { label: '营销窗口赛道', value: '3', unit: '个', foot: '高热 · 高正面', footChips: [{ label: '高热 · 高正面', tone: 'pos' }] },
  ],
  quadrants: [
    { key: 'green', title: '最佳营销窗口', sub: '高热度 · 高正面', items: [{ name: '半导体', heat: 92 }, { name: 'CPO 光模块', heat: 88 }, { name: 'AI 算力', heat: 81 }, { name: '机器人', heat: 72 }, { name: '有色金属', heat: 62 }] },
    { key: 'red', title: '争议高发区', sub: '高热度 · 低正面', items: [{ name: '创新药', heat: 78 }, { name: '黄金', heat: 57 }] },
    { key: 'blue', title: '潜力培育', sub: '低热度 · 高正面', items: [{ name: '券商', heat: 46 }] },
    { key: 'gray', title: '低关注区', sub: '低热度 · 低正面', items: [{ name: '军工', heat: 47 }, { name: '消费', heat: 43 }, { name: '红利低波', heat: 38 }, { name: '新能源', heat: 33 }] },
  ],
  insights: [
    { key: 'CPO', text: '连续 5 日升温至 88℃，全网新增内容仅 12 篇，供需缺口最大，建议本周优先投放。' },
    { key: '创新药', text: '热度 78℃ 但多空对立（看多 34% / 看空 38%），不宜做推荐型内容，适合机制科普。' },
    { key: '半导体', text: '7 日声量翻倍、负面仅 12%，是当前品牌曝光性价比最高的赛道。' },
    { key: '机器人', text: '热度 72℃ 但内容同质化严重，差异化切口在「人形机器人量产节奏」，可提前布局。' },
  ],
  sectors: [
    { name: '半导体', heat: 92, long: 68, short: 12, level: 'hot' },
    { name: 'CPO 光模块', heat: 88, long: 71, short: 9, level: 'hot' },
    { name: 'AI 算力', heat: 81, long: 62, short: 18, level: 'normal' },
    { name: '创新药', heat: 78, long: 34, short: 38, level: 'normal' },
    { name: '机器人', heat: 72, long: 58, short: 20, level: 'normal' },
    { name: '有色金属', heat: 62, long: 52, short: 21, level: 'normal' },
    { name: '黄金', heat: 57, long: 38, short: 22, level: 'normal' },
    { name: '券商', heat: 46, long: 54, short: 15, level: 'normal' },
    { name: '军工', heat: 47, long: 30, short: 24, level: 'normal' },
    { name: '红利低波', heat: 38, long: 18, short: 33, level: 'cold' },
    { name: '新能源', heat: 33, long: 31, short: 29, level: 'cold' },
  ],
  opportunities: [
    { title: '「CPO 的订单能见度已经排到明年 Q2，光模块是 AI 产业链上最确定的一环」', platform: '雪球', author: '@价值发现者 · 29.3 万粉', stats: '3.2 万互动', tone: '正面', angle: '植入角度：光模块订单拆解', match: '匹配 华宸AI算力混合A' },
    { title: '「创新药出海授权密集落地，这轮不是反弹，是政策 + 业绩的双击」', platform: '小红书', author: '@理财不二酱 · 86.4 万粉', stats: '2.8 万赞', tone: '正面', angle: '植入角度：出海授权案例科普', match: '匹配 创新药ETF联接C' },
    { title: '「半导体设备国产化率突破 35%，卡脖子最狠的环节正在松动」', platform: '公众号', author: '半导体行业观察', stats: '1.9 万阅读', tone: '正面', angle: '植入角度：国产替代进程', match: '匹配 华宸半导体精选A' },
  ],
}

export const kolDashboard: KolDashboard = {
  kpis: [
    { label: '监测达人', value: '326', unit: '位', delta: '全量', deltaTone: 'flat', foot: '实盘 148 · 纯观点 178' },
    { label: '24h 新增观点', value: '189', unit: '条', delta: '+24', deltaTone: 'up', foot: '126 位达人发声' },
    { label: '观点多空比', value: '102 : 40', delta: '偏多', deltaTone: 'flat', foot: '看多 102 · 看空 40' },
    { label: '公开实盘动作', value: '17', unit: '笔', delta: '+5', deltaTone: 'up', foot: '今日新增公开操作' },
    { label: '提及我司产品', value: '46', unit: '次', delta: '+8', deltaTone: 'up', foot: '近 24h 达人内容' },
    { label: '覆盖实盘 / 观点', value: '148 / 178', foot: '内容与交易分开统计', footChips: [{ label: '不构成申购归因', tone: 'plain' }] },
  ],
  filters: [
    { label: '全部', count: 326 },
    { label: '实盘观察', count: 148 },
    { label: '纯观点', count: 178 },
    { label: '今日有操作', count: 17 },
    { label: '提及我司', count: 12 },
  ],
  rows: [
    { name: '半导体老张', initial: '张', platform: '蚂蚁财富', fans: '38.2万', mark: '实盘', direction: '看多', focus: '半导体 · CPO', position: '实盘 126.4万', change: '+12.6万', changeTone: 'buy', updatedAt: '19:46' },
    { name: '理财不二酱', initial: '酱', platform: '小红书', fans: '86.4万', mark: '观点', direction: '看多', focus: '创新药', position: '无公开实盘', change: '笔记 3 篇', updatedAt: '19:33' },
    { name: 'AI信徒Kevin', initial: 'K', platform: '抖音', fans: '42.1万', mark: '观点', direction: '看空', focus: 'AI 算力', position: '无公开实盘', change: '视频 1 条', updatedAt: '19:42' },
    { name: '韭菜的自我修养', initial: '韭', platform: '天天基金', fans: '52.7万', mark: '实盘', direction: '看空', focus: '红利低波', position: '实盘 84.5万', change: '-8.2万', changeTone: 'sell', updatedAt: '19:12' },
    { name: '价值发现者', initial: '价', platform: '雪球', fans: '29.3万', mark: '实盘', direction: '中性', focus: '均衡配置', position: '实盘 46.1万', change: '调仓 2 笔', updatedAt: '19:38' },
    { name: '量化小透明', initial: '量', platform: '雪球', fans: '12.8万', mark: '观点', direction: '看多', focus: '中证 500', position: '无公开实盘', change: '长文 1 篇', updatedAt: '18:54' },
    { name: '基金老韭菜', initial: '基', platform: '天天基金', fans: '9.6万', mark: '实盘', direction: '中性', focus: '债基 · 稳健', position: '实盘 31.2万', change: '+2.1万', changeTone: 'buy', updatedAt: '18:20' },
  ],
  diagnosis: {
    name: '半导体老张', platform: '蚂蚁财富', mark: '实盘',
    metrics: [
      { label: '公开实盘规模', value: '126.4 万' },
      { label: '近 30 日发声', value: '18 条' },
      { label: '今日互动', value: '3.2 千' },
    ],
    directions: [
      { label: '看多 半导体', tone: 'pos' },
      { label: '看多 CPO 光模块', tone: 'pos' },
      { label: '看空 消费', tone: 'neg' },
    ],
    timeline: [
      { date: '11-26', text: '发文看多光模块订单能见度，公开加仓 3 万' },
      { date: '11-20', text: '提示 AI 算力短期过热，未减仓' },
      { date: '10-28', text: '清仓消费主题，转向半导体' },
    ],
    trades: [
      { date: '11-26', fund: '华宸半导体精选A', action: '买入', amount: '+3.0 万' },
      { date: '11-18', fund: '华宸AI算力混合A', action: '买入', amount: '+2.4 万' },
      { date: '11-05', fund: '华宸半导体精选A', action: '买入', amount: '+1.8 万' },
    ],
  },
  matrix: {
    cols: ['看多', '中性', '看空', '多空差'],
    rows: [
      { name: '半导体', values: [68, 20, 12, 56] },
      { name: 'CPO 光模块', values: [71, 20, 9, 62] },
      { name: 'AI 算力', values: [62, 20, 18, 44] },
      { name: '创新药', values: [34, 28, 38, -4] },
      { name: '红利低波', values: [18, 49, 33, -15] },
      { name: '消费', values: [26, 34, 40, -14] },
    ],
  },
  flows: [
    { time: '19:46', name: '半导体老张', platform: '蚂蚁财富', fund: '华宸半导体精选A', action: '买入', amount: '+3.0 万' },
    { time: '19:12', name: '韭菜的自我修养', platform: '天天基金', fund: '华宸红利低波ETF', action: '卖出', amount: '-8.2 万' },
    { time: '18:20', name: '基金老韭菜', platform: '天天基金', fund: '华宸均衡配置C', action: '买入', amount: '+2.1 万' },
    { time: '17:48', name: '价值发现者', platform: '雪球', fund: '华宸半导体精选A', action: '买入', amount: '+1.6 万' },
    { time: '16:32', name: '半导体老张', platform: '蚂蚁财富', fund: '华宸AI算力混合A', action: '买入', amount: '+2.4 万' },
  ],
  opinions: [
    { time: '19:46', name: '半导体老张', platform: '蚂蚁财富', summary: '光模块订单能见度到明年 Q2，回撤就是机会', sector: '半导体 · CPO', direction: '看多', influence: 'S 级 · 3.2 千互动' },
    { time: '19:42', name: 'AI信徒Kevin', platform: '抖音', summary: 'AI 算力估值已透支，追高就是接盘', sector: 'AI 算力', direction: '看空', influence: 'S 级 · 8.9 万播放' },
    { time: '19:33', name: '理财不二酱', platform: '小红书', summary: '创新药是政策底 + 出海授权双击，先站对赛道', sector: '创新药', direction: '看多', influence: 'A 级 · 2.8 万赞' },
    { time: '19:12', name: '韭菜的自我修养', platform: '天天基金', summary: '红利低波减仓 8 万，防守一年该换方向', sector: '红利低波', direction: '看空', influence: 'A 级 · 1.6 千互动' },
    { time: '18:54', name: '量化小透明', platform: '雪球', summary: '中证 500 估值分位仍在低位，分批布局', sector: '宽基', direction: '看多', influence: 'B 级 · 860 互动' },
    { time: '18:20', name: '基金老韭菜', platform: '天天基金', summary: '债基继续拿着，等权益回调再加', sector: '债基', direction: '中性', influence: 'B 级 · 420 互动' },
  ],
}

/**
 * 舆情中台数据接口。
 * 目前返回 mock；后端就绪后把每个方法替换为真实请求，返回结构保持不变。
 */
export const sentimentDashboardApi = {
  overview: async (_sample: boolean): Promise<OverviewDashboard> => overviewDashboard,
  product: async (_sample: boolean): Promise<ProductDashboard> => productDashboard,
  sector: async (_sample: boolean): Promise<SectorDashboard> => sectorDashboard,
  kol: async (_sample: boolean): Promise<KolDashboard> => kolDashboard,
}
