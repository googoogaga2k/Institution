import { MonthHeatmap, MonthHeatmapScale, type MonthHeatmapDay } from '@/components/charts'
import { CreatorPerformanceRadar } from '@/components/creator-profile-content'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { Switch } from '@/components/ui/checkbox'
import { InfoTip } from '@/components/ui/tooltip'
import type { CreatorDetail, Holding, Operation } from '@/lib/creator-api'
import { num } from '@/lib/format'
import { CreatorCalendarPreview } from './creator-calendar-preview'
import { amount, PanelTitle } from './creator-home-overview'
import { confirmedAmount, dayLabel, operationAction, operationActions, operationDates } from './creator-operation-model'

function calendarDay(
  date: string,
  rows: Operation[],
  isCompanyFund: (code: string | null) => boolean,
  companies: ReadonlyMap<string, string>,
): MonthHeatmapDay {
  const actions = new Set(rows.map(operationAction))
  const count = rows.length
  const total = confirmedAmount(rows)
  const allAutoInvest = actions.size === 1 && actions.has('auto_invest')
  const level = count === 0 ? 0 : count <= 2 ? (allAutoInvest ? 1 : 2) : count <= 5 ? 3 : 4
  const funds = new Set<string>()
  for (const row of rows) {
    const source = row.fundCode || row.fundName
    const target = row.targetFundCode || row.targetFundName
    if (source) funds.add(source)
    if (target) funds.add(target)
  }
  const company = rows.some(row => isCompanyFund(row.fundCode) || isCompanyFund(row.targetFundCode))
  const label = dayLabel(date)
  return {
    date, count, level, label: `${label} · ${count} 笔`,
    amount: total != null && total > 0 ? '¥' + num(total, Number.isInteger(total) ? 0 : 2) : undefined,
    markers: <>
      {operationActions.filter(action => actions.has(action.value)).map(action => (
        <i className="cp-op-dot" key={action.value} data-action={action.value} />
      ))}
      {company && <i className="cp-company-dot" />}
    </>,
    tooltip: <CreatorCalendarPreview date={date} rows={rows} fundCount={funds.size} companies={companies} />,
  }
}

export function CreatorTradeCalendar({
  from, through, dateRows, holdings, selectedDate, highlightedDate, hideAutoInvest, onHideAutoInvest,
  onSelect, isCompanyFund, loading, failed, retry,
}: {
  from: string | null
  through: string | null
  dateRows: ReadonlyMap<string, Operation[]>
  holdings: Holding[]
  selectedDate: string | null
  highlightedDate: string | null
  hideAutoInvest: boolean
  onHideAutoInvest: (next: boolean) => void
  onSelect: (date: string) => void
  isCompanyFund: (code: string | null) => boolean
  loading: boolean
  failed: boolean
  retry: () => void
}) {
  const days = operationDates(from, through)
  const companies = new Map<string, string>()
  for (const holding of holdings) {
    if (holding.fundCode && holding.company) companies.set(holding.fundCode, holding.company)
  }
  return <article className="cp-card cp-trade-calendar" id="creator-fund-operations" aria-label="基金操作日历">
    <header className="cp-title cp-calendar-heading">
      <h2>基金操作日历</h2>
      <InfoTip size="xsm" label="基金操作日历说明"
        content="按当前筛选后的操作笔数着色，包含待确认足迹。统计周期内的日期可筛选流水。转换确认金额只计一端，缺少确认金额时显示一字线。" />
      {from && through && <small className="figure cp-calendar-period">{from} 至 {through}</small>}
      <aside><Switch size="sm" label="隐藏定投" checked={hideAutoInvest} onCheckedChange={onHideAutoInvest} /></aside>
    </header>
    <div className="cp-calendar-legend">
      <div className="cp-calendar-types" aria-label="操作类型图例">
        {operationActions.map(action => (
          <span key={action.value} data-muted={action.value === 'auto_invest' && hideAutoInvest || undefined}>
            <i className="cp-op-dot" data-action={action.value} aria-hidden="true" />{action.label}
          </span>
        ))}
      </div>
      <MonthHeatmapScale />
    </div>
    {failed ? <PanelFeedback title="基金操作日历加载失败" onRetry={retry} /> :
      loading ? <Skeleton className="h-72 w-full rounded-lg" /> :
      from && through && days.length ? <MonthHeatmap from={from} through={through} tooltipClassName="cp-calendar-preview-popover"
        days={days.map(date => calendarDay(date, dateRows.get(date) ?? [], isCompanyFund, companies))}
        selectedDate={selectedDate} highlightedDate={highlightedDate} controls="creator-activity" onSelect={onSelect} /> :
      <DataPlaceholder size="compact" title="暂无可用的操作统计周期" />}
  </article>
}

export function CreatorAbility({ profile, onlyCompany }: { profile: CreatorDetail; onlyCompany: boolean }) {
  const data = profile.performance
  const axes = [data?.profit, data?.risk, data?.positive]
  const hasScores = axes.some(axis => amount(axis?.radius) != null)
  const hasMetrics = axes.some(axis => amount(axis?.value) != null)
  const available = !onlyCompany && (hasScores || hasMetrics)
  return <article className="cp-card cp-ability" aria-label="实盘能力">
    <PanelTitle title="实盘能力" end={available && profile.performanceDate && <small>{profile.performanceDate}</small>} />
    <div className="cp-ability-body">
      {available ? <CreatorPerformanceRadar data={data} /> : <DataPlaceholder size="inline"
        title={onlyCompany ? '暂无本公司维度的实盘能力数据' : '暂无平台披露的能力指标'} />}
    </div>
  </article>
}
