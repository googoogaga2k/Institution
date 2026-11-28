import { useQuery } from '@tanstack/react-query'
import { pcRequest } from '@/lib/api'
import { EMPTY, num, pct } from '@/lib/format'
import { session } from '@/lib/session'
import type { Amount } from '@/lib/creator-api'

export type RiskLevel = 'low' | 'medium' | 'high'
export type PrivateBand = 'low' | 'medium' | 'high'
export type EvaluationRiskEvent = {
  date: string
  type: string
  description: string
  result: string | null
  state: string
  sentimentPostId: string | null
  severe: boolean
}
export type CreatorEvaluation = {
  risk: RiskLevel | null
  updatedAt: string | null
  intentUpdatedOn: string | null
  closedCooperations: number | null
  totalCooperations: number | null
  manual: {
    ageDistribution: Amount[] | null
    malePct: Amount | null
    audienceLevel: string | null
    regions: { name: string; pct: Amount }[] | null
    urbanPct: Amount | null
    styles: string[] | null
    team: { type: string; size: number | null; roles: string | null } | null
    offlineCooperations: number | null
    cooperationScore: Amount | null
    campaignScore: Amount | null
    cooperationNote: string | null
    intentBoards: string[] | null
    privateConversionPct: Amount | null
    privateConversionBand: PrivateBand | null
    privateChannels: string[] | null
    activities: string[] | null
    activityRating: string | null
    riskEvents: EvaluationRiskEvent[] | null
    riskCheckedOn: string | null
  } | null
  analytics: {
    frequency: string | null
    averageWeekly: Amount | null
    weeks: { start: string; count: number | null }[]
    fundTypes: EvaluationContribution[]
    boards: EvaluationContribution[]
    holdingsOn: string | null
    frequencyOn: string | null
    annualReturn: Amount | null
    annualReturnOn: string | null
  } | null
}
export type EvaluationContribution = { code: string; label: string; pct: Amount }
export type EvaluationCatalog = {
  boards: { code: string; name: string; type: string }[]
  enums: Record<string, string[]>
  riskLevels: { value: RiskLevel; label: string }[]
  riskStates: { value: string; label: string }[]
}
export type EvaluationBenchmark = { cooperationScore: Amount | null; campaignScore: Amount | null }
type EvaluationDirectory = { rows: Record<string, CreatorEvaluation>; catalog: EvaluationCatalog; benchmark: EvaluationBenchmark }

export function useCreatorEvaluations(ids?: readonly string[], enabled = true, onlyCompany = false) {
  const accountId = session.get()?.account.id
  const requested = ids?.toSorted().join(',')
  return useQuery({
    queryKey: ['creators', 'evaluations', accountId, requested ?? null, onlyCompany],
    queryFn: ({ signal }) => pcRequest<EvaluationDirectory>('/creators/evaluations', {
      base: '/portal/pc',
      token: session.get()?.token,
      params: { ids: requested || undefined, onlyCompany: onlyCompany || undefined },
      signal,
    }),
    enabled: enabled && Boolean(accountId) && (ids == null || Boolean(ids.length)),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
}

export function evaluationNumber(value: Amount | null | undefined) {
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
export function evaluationPct(value: Amount | null | undefined, digits = 1) {
  const number = evaluationNumber(value)
  return number == null ? EMPTY : num(number, digits) + '%'
}
export function evaluationReturn(value: Amount | null | undefined) {
  return pct(evaluationNumber(value))
}
export function evaluationScore(value: Amount | null | undefined) {
  return num(evaluationNumber(value), 1)
}

export function mainAge(evaluation: CreatorEvaluation | undefined, catalog: EvaluationCatalog | undefined) {
  const values = evaluation?.manual?.ageDistribution?.map(Number)
  return values?.length ? catalog?.enums.ageGroups?.[values.indexOf(Math.max(...values))] : undefined
}

export const privateLabels: Record<PrivateBand, string> = { low: '低', medium: '中', high: '高' }
export function privateBand(manual: CreatorEvaluation['manual'] | undefined): PrivateBand | null {
  const rate = evaluationNumber(manual?.privateConversionPct)
  if (rate != null) return rate < 2 ? 'low' : rate <= 5 ? 'medium' : 'high'
  return manual?.privateConversionBand ?? null
}
export function privateRate(manual: CreatorEvaluation['manual'] | undefined) {
  const range = privateBand(manual)
  return manual?.privateConversionPct != null ? evaluationPct(manual.privateConversionPct, 2)
    : range ? privateLabels[range] + '档' : EMPTY
}

export function boardNames(catalog: EvaluationCatalog | undefined) {
  return new Map(catalog?.boards.map(board => [board.code, board.name]))
}

export const EVALUATION_FILTERS = [
  'profitFundType', 'profitBoard', 'intentBoard', 'audienceLevel', 'creatorStyle', 'excludeHighRisk',
  'minCooperation', 'activity', 'holdingFrequency', 'teamType', 'privateBand',
] as const
export type EvaluationFilters = Partial<Record<Exclude<(typeof EVALUATION_FILTERS)[number], 'excludeHighRisk'>, string>> & {
  excludeHighRisk?: true
}

export function matchesCreatorEvaluation(evaluation: CreatorEvaluation | undefined, filters: EvaluationFilters) {
  const { manual, analytics, risk } = evaluation ?? {}
  if (filters.excludeHighRisk && risk === 'high') return false
  if (filters.profitFundType && !analytics?.fundTypes.some(row => row.code === filters.profitFundType)) return false
  if (filters.profitBoard && !analytics?.boards.some(row => row.code === filters.profitBoard)) return false
  if (filters.intentBoard && !manual?.intentBoards?.includes(filters.intentBoard)) return false
  if (filters.audienceLevel && manual?.audienceLevel !== filters.audienceLevel) return false
  if (filters.creatorStyle && !manual?.styles?.includes(filters.creatorStyle)) return false
  if (filters.minCooperation) {
    const score = evaluationNumber(manual?.cooperationScore)
    if (score == null || score < Number(filters.minCooperation)) return false
  }
  if (filters.activity && !manual?.activities?.includes(filters.activity)) return false
  if (filters.holdingFrequency && analytics?.frequency !== filters.holdingFrequency) return false
  if (filters.teamType && manual?.team?.type !== filters.teamType) return false
  return !filters.privateBand || privateBand(manual) === filters.privateBand
}
