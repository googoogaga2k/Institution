import { queryOptions } from '@tanstack/react-query'
import { pcRequest } from './api'
import { session } from './session'
import type { Amount, BenchmarkLine, DossierCharts } from './product-api'

type TextFields<K extends string> = Partial<Record<K, string | null>>
export type ResearchIndicator = TextFields<'title' | 'formatedValue' | 'rankDescV2' | 'rankPercentDesc' | 'updateDate'> & {
  rankNum?: number; rankCnt?: number
}
export const indicatorGroups = {
  earningCapacity: '收益能力', antiRiskFluctuation: '抗风险波动', costPerformance: '性价比',
  stockPickStyle: '选股风格', historicalBackTesting: '历史回测',
} as const
type RankBand = Partial<Record<'ASSET_MIXED_TYPE' | 'GOLD_V5_ACTIVE_SAME_TRACK' | 'GOLD_V5_ACTIVE_SEG' | 'GOLD_V5_PASSIVE_TRACE_INDEX', string>>
type RankSample = { rankCnt?: number; rankNum?: number }
export type FundResearch = {
  facts: {
    identity: TextFields<'fullName' | 'fundTypeName' | 'companyName' | 'trusteeName' | 'establishmentDate' | 'industryDesc' | 'profilePdf'>
    classification: TextFields<'afterClassifyL0Name' | 'afterClassifyL1Name' | 'afterClassifyL2ToCName' | 'benchmarkIndexName'>
    issue: TextFields<'issueStartDate' | 'issueEndDate' | 'raiseStartDate' | 'raiseEndDate' | 'riskEvaluationName' |
      'saleStatus' | 'saleEnable' | 'redeemCycleUnitMsg'> & { operationMethodLabel?: string[]; lockInPeriodFlag?: boolean; redeemCycle?: Amount }
    tradeStatus: { desc?: string; closeBuy?: boolean; closeSell?: boolean }
    purchase: TextFields<'ratio' | 'ratioText' | 'ratioDiscountDisplay' | 'purchaseDate' | 'shareConfirmDate' | 'purchaseProfitDate'> & { isRatioDiscount?: boolean }
    tradeNotes: TextFields<'title' | 'desc'>[]
    managers: (TextFields<'name' | 'brief' | 'practice_desc' | 'office_date_desc' | 'work_year_desc' | 'office_year_desc'> &
      { earnings?: Amount })[]
    rankings: { period: string; periodDesc?: string; yieldValue?: Amount; order?: RankBand; count?: RankBand; orderLevelDesc?: RankBand }[]
    drawdownRanks: { period: string; periodDesc?: string; maxDrawdown?: Amount; similarRank?: RankSample; similarRank5A?: RankSample }[]
    aipNames: TextFields<'fpaAipName' | 'smartAipName'>
    indicators: Record<keyof typeof indicatorGroups, ResearchIndicator[]>
    buyGroups: { bucket_index: number; range_label?: string; avg_hold_days?: Amount; avg_trade_freq?: Amount;
      buy_point_distribution?: string; buy_point_seq?: string[] }[]
    shop: TextFields<'shopName' | 'shopUrl'>
    topics: TextFields<'name' | 'url'>[]
    relatedPlate: TextFields<'name' | 'plateName' | 'url'>
  }
  performance: Record<string, (BenchmarkLine & { type: string })[]>
  drawdown: Record<string, { maxDrawdownPct: Amount | null; beginDate: string | null; bottomDate: string | null;
    recoverDate: string | null; recoverDays: number | null; recoverDesc: string | null; points: { d: string; v: Amount; t: string | null }[] }>
  investors: (NonNullable<DossierCharts['investor']> & { personalSharesText?: string | null; institutionSharesText?: string | null })[]
  scaleQuarters: DossierCharts['scaleQuarters']
  assetAllocations: { reportDate: string; name: string; navPct: Amount | null; assetPct: Amount | null }[]
  platformDate: string | null
  platform: TextFields<'isGoldFund' | 'PLATFORM_SELECTED' | 'cardCodes' | 'closedCycleText' | 'empty' | 'estimateOffLineText'> & {
    boardTags: { type?: string; tagList?: { name?: string }[] }[]
    managerProfiles: TextFields<'name' | 'picture' | 'practiceDesc' | 'workYearDesc' | 'officeYearDesc' | 'officeDateDesc' | 'earnings' | 'fopBriefDesc'>[]
    industryReport?: { reportDate?: string; data?: TextFields<'industryName' | 'netWorthRatio'>[] } | null
    stockReport?: { reportDate?: string; assetAnalysis?: { analysisText?: string };
      data?: TextFields<'assetCode' | 'assetName' | 'relatedPlateName' | 'quotationEvent' | 'changeRatio' | 'trend' | 'priceRatio' | 'netWorthRatio'>[] } | null
    aip: TextFields<'title' | 'fpaYield' | 'smartYield'>[]; grid: TextFields<'sceneCode' | 'bizSuccess'>[]
    selectedItems: TextFields<'title' | 'name' | 'desc' | 'url'>[]
  }
}

export function boardTagNames(research?: FundResearch, group?: string) {
  return [...new Set((research?.platform.boardTags ?? []).filter(row => row && (!group || row.type === group))
    .flatMap(row => row.tagList ?? []).flatMap(tag => tag?.name ? [tag.name] : []))]
}

export function fundResearchQuery(code: string) {
  const accountId = session.get()?.account.id
  return queryOptions({
    queryKey: ['funds', code, 'research', accountId],
    queryFn: ({ signal }) => pcRequest<FundResearch>('/funds/' + encodeURIComponent(code) + '/research', {
      base: '/portal/pc', token: session.get()?.token, signal,
    }),
    staleTime: 60_000,
  })
}

const shanghaiDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' })
export function disclosureDate(raw?: string | null) {
  if (!raw) return ''
  if (/^\d{8}$/.test(raw)) return raw.slice(0, 4) + '-' + raw.slice(4, 6) + '-' + raw.slice(6)
  if (raw.includes('T') && Number.isFinite(Date.parse(raw))) return shanghaiDate.format(new Date(raw))
  return raw
}

export function sourceText(raw?: string | null) {
  return raw?.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/&nbsp;?/gi, ' ').trim() || ''
}

export function sourceLink(...sources: (string | null | undefined)[]) {
  let appUrl: string | undefined
  for (const raw of sources) {
    if (!raw || !URL.canParse(raw)) continue
    const url = new URL(raw)
    if (['https:', 'http:'].includes(url.protocol) && url.hostname) return url.href
    if (['alipays:', 'afwealth:'].includes(url.protocol) && url.hostname === 'platformapi') {
      appUrl ??= url.href
      const web = url.searchParams.get('url')
      if (web && URL.canParse(web) && ['https:', 'http:'].includes(new URL(web).protocol)) return new URL(web).href
    }
  }
  return appUrl
}
