import { Check, ChevronDown, Plus } from 'lucide-react'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { FilterMenu } from '@/components/filter-menu'
import { Button } from '@/components/ui/button'
import { Token } from '@/components/ui/badge'
import { Tooltip } from '@/components/ui/tooltip'
import { toast } from '@/components/ui/sonner'
import { compare, COMPARE_MAX, useCompare } from '@/lib/compare'
import type { CreatorRow } from '@/lib/creator-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import {
  boardNames, evaluationNumber, evaluationPct, evaluationScore, evaluationReturn, mainAge, privateLabels, privateRate,
  type CreatorEvaluation, type EvaluationCatalog, type EvaluationFilters,
} from '@/lib/creator-evaluation'
import { EMPTY, num } from '@/lib/format'

const toOptions = (list: readonly string[] | undefined) => (list ?? []).map(value => ({ value, label: value }))

export function evaluationFilterOptions(catalog: EvaluationCatalog | undefined, rows: Record<string, CreatorEvaluation> | undefined) {
  const types = [...new Set(Object.values(rows ?? {}).flatMap(row => row.analytics?.fundTypes.map(fund => fund.label) ?? []))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
  const boards = catalog?.boards.map(board => ({ value: board.code, label: board.name })) ?? []
  return {
    profitFundType: { label: '主要收益品类', options: toOptions(types) },
    profitBoard: { label: '主要收益板块', options: boards },
    intentBoard: { label: '意向/看好板块', options: boards },
    audienceLevel: { label: '粉丝专业程度', options: toOptions(catalog?.enums.audienceLevels) },
    creatorStyle: { label: '达人风格', options: toOptions(catalog?.enums.styles) },
    minCooperation: { label: '商务配合度', options: ['3', '4', '4.5', '5'].map(value => ({ value, label: value + ' 分及以上' })) },
    activity: { label: '活动能力', options: toOptions(catalog?.enums.activities) },
    holdingFrequency: { label: '持仓更新频率', options: toOptions(['高频', '中频', '低频']) },
    teamType: { label: '团队情况', options: toOptions(catalog?.enums.teams) },
    privateBand: { label: '私域转化率', options: Object.entries(privateLabels).map(([value, label]) => ({ value, label: label + '档' })) },
  }
}

export function CreatorEvaluationFilters({ options, filters, onChange }: {
  options: ReturnType<typeof evaluationFilterOptions>; filters: EvaluationFilters; onChange: (patch: EvaluationFilters) => void
}) {
  const menu = (key: keyof typeof options) => <FilterMenu key={key} variant="input" label={options[key].label} compactValue
    value={filters[key] ?? ''} width={140} options={[{ value: '', label: '全部' }, ...options[key].options]}
    onChange={value => onChange({ [key]: value || undefined })} />
  const extra = ['minCooperation', 'activity', 'holdingFrequency', 'teamType', 'privateBand'] as const
  return <section aria-label="达人评估筛选" className="space-y-2 rounded-lg border border-border bg-card px-3 py-2.5">
    <div className="flex flex-wrap items-center gap-2">
      {(['profitFundType', 'profitBoard', 'intentBoard', 'audienceLevel', 'creatorStyle'] as const).map(menu)}
      <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-xs">
        <input type="checkbox" className="size-3.5 accent-primary" checked={Boolean(filters.excludeHighRisk)}
          onChange={event => onChange({ excludeHighRisk: event.target.checked ? true : undefined })} />
        排除高风险
      </label>
    </div>
    <details className="group text-xs" key={extra.some(key => filters[key]) ? 'filtered' : 'default'} open={extra.some(key => filters[key]) || undefined}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 py-1 font-medium text-muted-foreground [&::-webkit-details-marker]:hidden">
        更多评估筛选 <ChevronDown size={13} className="group-open:rotate-180" />
      </summary>
      <div className="flex flex-wrap gap-2 pt-1.5">{extra.map(menu)}</div>
    </details>
  </section>
}

export function EvaluationAudienceCell({ row, evaluation, catalog }: {
  row: CreatorRow; evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog
}) {
  const fans = evaluationNumber(row.fans)
  const male = evaluation?.manual?.malePct
  const age = mainAge(evaluation, catalog)
  const genderAge = [male != null ? '男 ' + evaluationPct(male) : null, age ? '主力 ' + age : null].filter(Boolean).join(' · ')
  return <div className="min-w-0 space-y-1">
    <div className="flex flex-wrap items-center gap-1.5">
      <b className="tabular-nums" title={fans == null ? undefined : num(fans, 0) + ' 位粉丝'}>{fans != null && fans >= 10000 ? num(fans / 10000, 1) + ' 万' : num(fans, 0)}</b>
      {evaluation?.manual?.audienceLevel && <Token size="sm" variant="muted" label={evaluation.manual.audienceLevel} />}
    </div>
    <div className="truncate text-xs text-muted-foreground" title={genderAge || undefined}>{genderAge || EMPTY}</div>
  </div>
}

export function EvaluationPerformanceCell({ evaluation }: { evaluation?: CreatorEvaluation }) {
  const analytics = evaluation?.analytics
  const summary = [analytics?.fundTypes[0]?.label, ...analytics?.boards.slice(0, 2).map(board => board.label) ?? []].filter(Boolean).join(' · ')
  const annual = analytics?.annualReturn
  const performance = [analytics?.frequency, annual != null ? '近一年 ' + evaluationReturn(annual) : null].filter(Boolean).join(' · ')
  return <div className="min-w-0 space-y-1">
    <div className="truncate font-medium" title={summary || undefined}>{summary || EMPTY}</div>
    <div className="truncate text-xs text-muted-foreground tabular-nums" title={performance || undefined}>{performance || EMPTY}</div>
  </div>
}

export function EvaluationIntentCell({ evaluation, catalog }: { evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog }) {
  const labels = boardNames(catalog)
  const boards = (evaluation?.manual?.intentBoards ?? []).filter(code => labels.has(code))
  const matches = new Set(evaluation?.analytics?.boards.map(row => row.code))
  const names = boards.map(code => labels.get(code)!)
  return names.length ? <div className="flex min-w-0 flex-wrap gap-1">
    {boards.slice(0, 3).map(code => <Token key={code} size="sm" variant="blue" title={matches.has(code) ? '持仓重合' : undefined}
      icon={matches.has(code) ? <Check size={11} aria-label="持仓重合" /> : undefined} label={labels.get(code)} />)}
    {names.length > 3 && <Tooltip content={names.slice(3).join('、')}><span className="text-xs text-muted-foreground">+{names.length - 3}</span></Tooltip>}
  </div> : <span className="text-xs text-muted-foreground">{EMPTY}</span>
}

export function EvaluationCooperationCell({ evaluation }: { evaluation?: CreatorEvaluation }) {
  const manual = evaluation?.manual
  const scores = manual?.cooperationScore != null || manual?.campaignScore != null
    ? evaluationScore(manual.cooperationScore) + ' / ' + evaluationScore(manual.campaignScore) : null
  const count = evaluation?.totalCooperations
  const activities = manual?.activities?.join('、')
  const rate = privateRate(manual)
  const summary = [rate !== EMPTY ? '私域 ' + rate : null, activities].filter(Boolean).join(' · ')
  return <div className="min-w-0 space-y-1">
    <div className="flex gap-1.5 font-medium tabular-nums">
      {scores && <span title="商务配合度 / 投放效果">{scores}</span>}
      {scores && count != null && <span className="text-muted-foreground" aria-hidden>·</span>}
      {count != null && <span title="历史合作次数">{count} 次</span>}
      {!scores && count == null && EMPTY}
    </div>
    <div className="truncate text-xs text-muted-foreground" title={summary || undefined}>{summary || EMPTY}</div>
  </div>
}

export function EvaluationActions({ row }: { row: CreatorRow }) {
  const selected = useCompare().some(item => item.kind === 'creator' && item.id === row.id)
  const name = creatorDisplayName(row.name, row.id)
  return <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
    <DetailLink to="/creators/$creatorId" params={{ creatorId: row.id }} hash="creator-evaluation" className="text-xs font-medium text-primary hover:underline">
      查看详情
    </DetailLink>
    <Button variant="ghost" size="sm" className="h-6 min-h-0 px-1 text-xs"
      label={selected ? '已加入' : '对比'} icon={selected ? <Check size={12} /> : <Plus size={12} />}
      aria-label={selected ? '从对比池移除 ' + name : '将 ' + name + ' 加入对比池'}
      aria-pressed={selected}
      onClick={() => {
        const result = compare.toggle({ kind: 'creator', id: row.id, name, sub: row.platforms[0]?.name })
        if (result === 'full') toast.error('对比池最多加入 ' + COMPARE_MAX + ' 项')
      }} />
  </div>
}
