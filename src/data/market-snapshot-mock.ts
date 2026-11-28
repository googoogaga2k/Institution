/**
 * ⚠️ 本文件全部是模拟数据，不是采集结果，界面必须带「示例」标记。
 *
 * 每一项对应的采集缺口（见 docs/collect-requirements.md / docs/page-plan.md）：
 * - MARKET_INDICES / MARKET_TURNOVER / SECTOR_QUOTES …… P2-5 行情快照（指数日行情、成交额、资金流、行业板块）
 * - THEME_HOTSPOTS ………………………………………………………… P2-5（概念板块、政策事件、热点标签）
 * - CONTENT_EXPOSURE / COMPANY_CONTENT …………………………… P0-2 达人内容归档（阅读 / 曝光 / 互动）
 * - SENTIMENT_AI ……………………………………………………………… P1-3 舆情主体归档 + 情绪判定 + 事件聚合 + AI 归纳
 *
 * 为什么单独一个文件：这些数字目前没有任何真实来源，混进 market.ts / aggregate.ts
 * 会让人误以为是算出来的。接入接口后整文件删除，由下列接口替换：
 *   GET /api/institution/market/indices
 *   GET /api/institution/market/flow
 *   GET /api/institution/market/sectors
 *   GET /api/institution/market/themes
 *   GET /api/institution/funds/{code}/content
 *   GET /api/institution/companies/{owner}/content
 *   GET /api/institution/sentiment/analysis
 *
 * 口径：金额单位元（展示时转亿/万），涨跌幅为百分数，资金流正数为净流入。
 * 中国习惯：涨用红（text-positive）、跌用绿（text-negative），由渲染层决定。
 */

/** 主要指数：trend 是近 20 个交易日的收盘价，用于迷你走势线 */
export type IndexQuote = {
  code: string
  name: string
  close: number
  changePct: number
  turnoverYi: number
  trend: number[]
  demo: true
}

const trendOf = (base: number, seed: number) =>
  Array.from({ length: 20 }, (_, index) =>
    Number((base * (1 + Math.sin((index + seed) / 2.6) * 0.012 + (index - 10) * 0.0008)).toFixed(2)),
  )

export const MARKET_INDICES: IndexQuote[] = [
  { code: '000001', name: '上证指数', close: 3428.76, changePct: 0.62, turnoverYi: 5842, trend: trendOf(3400, 1), demo: true },
  { code: '399001', name: '深证成指', close: 10942.31, changePct: 0.88, turnoverYi: 7216, trend: trendOf(10850, 3), demo: true },
  { code: '399006', name: '创业板指', close: 2286.45, changePct: 1.34, turnoverYi: 3187, trend: trendOf(2250, 5), demo: true },
  { code: '000300', name: '沪深 300', close: 4021.18, changePct: 0.41, turnoverYi: 3420, trend: trendOf(4000, 7), demo: true },
  { code: '000905', name: '中证 500', close: 6138.92, changePct: -0.27, turnoverYi: 2108, trend: trendOf(6150, 9), demo: true },
]

/** 市场成交额与资金流：单位亿元，北向/主力为当日净额 */
export const MARKET_TURNOVER = {
  totalYi: 13058,
  shYi: 5842,
  szYi: 7216,
  northNetYi: 48.6,
  mainNetInYi: -126.4,
  marginBalanceYi: 18432,
  upCount: 2871,
  downCount: 2146,
  demo: true as const,
}

/** 行业板块：涨跌、资金流、龙头股与关联基金 */
export type SectorQuote = {
  name: string
  changePct: number
  netFlowYi: number
  turnoverYi: number
  /** 龙头股：名称与涨跌幅分开存。拼成一个字符串就没法让两行数字右边缘对齐 */
  leadingStock: { name: string; changePct: number }
  related: Array<{ code: string; name: string }>
  demo: true
}

export const SECTOR_QUOTES: SectorQuote[] = [
  {
    name: '半导体', changePct: 2.41, netFlowYi: 62.8, turnoverYi: 986,
    leadingStock: { name: '中芯国际', changePct: 5.12 },
    related: [{ code: '008987', name: '广发上海金 ETF 联接 C' }, { code: '017811', name: '东方人工智能主题混合C' }],
    demo: true,
  },
  {
    name: '黄金', changePct: 1.86, netFlowYi: 34.2, turnoverYi: 412,
    leadingStock: { name: '山东黄金', changePct: 3.42 },
    related: [{ code: '008987', name: '广发上海金 ETF 联接 C' }],
    demo: true,
  },
  {
    name: '创新药', changePct: 1.52, netFlowYi: 21.7, turnoverYi: 528,
    leadingStock: { name: '恒瑞医药', changePct: 2.76 },
    related: [{ code: '003096', name: '广发全球医疗保健指数' }],
    demo: true,
  },
  {
    name: '军工', changePct: 0.94, netFlowYi: 12.4, turnoverYi: 336,
    leadingStock: { name: '中航沈飞', changePct: 1.88 },
    related: [],
    demo: true,
  },
  {
    name: '红利低波', changePct: -0.38, netFlowYi: -18.6, turnoverYi: 274,
    leadingStock: { name: '长江电力', changePct: -0.62 },
    related: [{ code: '010377', name: '广发恒生高股息 ETF 联接 C' }],
    demo: true,
  },
  {
    name: '白酒', changePct: -1.12, netFlowYi: -27.3, turnoverYi: 318,
    leadingStock: { name: '贵州茅台', changePct: -1.46 },
    related: [{ code: '161725', name: '招商中证白酒指数A' }],
    demo: true,
  },
]

/** 主题热点：热度为近 24 小时相关资讯 + 讨论量归一化后的读数 */
export type ThemeHotspot = {
  name: string
  heat: number
  changePct: number
  policy: string
  related: Array<{ code: string; name: string }>
  demo: true
}

export const THEME_HOTSPOTS: ThemeHotspot[] = [
  { name: '国产算力', heat: 96, changePct: 3.12, policy: '算力基础设施专项规划征求意见', related: [{ code: '017811', name: '东方人工智能主题混合C' }], demo: true },
  { name: '黄金配置', heat: 88, changePct: 1.86, policy: '央行连续增持黄金储备', related: [{ code: '008987', name: '广发上海金 ETF 联接 C' }], demo: true },
  { name: '创新药出海', heat: 74, changePct: 1.52, policy: '医保谈判结果落地', related: [{ code: '003096', name: '广发全球医疗保健指数' }], demo: true },
  { name: '红利资产', heat: 61, changePct: -0.38, policy: '公募费率改革第三阶段', related: [{ code: '010377', name: '广发恒生高股息 ETF 联接 C' }], demo: true },
  { name: '机器人', heat: 57, changePct: 2.08, policy: '人形机器人产业链白皮书', related: [], demo: true },
]

/** 基金内容曝光与浏览：P0-2 归档后按基金聚合。trend 为近 7 日阅读量 */
export type ContentExposure = {
  fundCode: string
  posts: number
  views: number
  reads: number
  interactions: number
  trend: number[]
  demo: true
}

export const CONTENT_EXPOSURE: ContentExposure[] = [
  { fundCode: '008987', posts: 42, views: 186400, reads: 92300, interactions: 6840, trend: [8200, 9600, 11200, 13800, 12400, 16800, 20300], demo: true },
  { fundCode: '017811', posts: 36, views: 142800, reads: 71600, interactions: 5120, trend: [6400, 7200, 9800, 10400, 11600, 13200, 13000], demo: true },
  { fundCode: '003096', posts: 18, views: 64200, reads: 31800, interactions: 2140, trend: [3200, 3800, 4100, 4600, 5200, 6800, 7200], demo: true },
  { fundCode: '010377', posts: 12, views: 38600, reads: 19400, interactions: 1280, trend: [1800, 2100, 2600, 2400, 3200, 3400, 3900], demo: true },
]

export function contentExposureOf(code: string): ContentExposure | null {
  return CONTENT_EXPOSURE.find(item => item.fundCode === code) ?? null
}

/** 公司内容传播：达人发帖数、曝光量、互动量与主要平台 */
export type CompanyContent = {
  owner: string
  posts: number
  views: number
  interactions: number
  platforms: string[]
  topCreators: string[]
  demo: true
}

export const COMPANY_CONTENT: CompanyContent[] = [
  { owner: '广发基金', posts: 128, views: 486200, interactions: 21400, platforms: ['小红书', '雪球', '支付宝'], topCreators: ['基金投顾小周', '指数观察'], demo: true },
  { owner: '易方达基金', posts: 96, views: 372800, interactions: 16800, platforms: ['雪球', '抖音'], topCreators: ['老张聊基'], demo: true },
  { owner: '华夏基金', posts: 84, views: 301400, interactions: 13200, platforms: ['小红书', '微信公众号'], topCreators: ['ETF 笔记'], demo: true },
]

export function companyContentOf(owner: string): CompanyContent | null {
  return COMPANY_CONTENT.find(item => item.owner === owner) ?? null
}

