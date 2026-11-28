import { useId, useMemo, useState, type ReactNode } from 'react'
import { ViewTabs } from '@/components/view-tabs'
import { DataPlaceholder } from '@/components/data-state'
import { TimeSeriesChart } from '@/components/charts'
import { PriceChange } from '@/components/price-change'
import { fundDrawdown } from '@/lib/fund-performance'
import { numeric } from '@/lib/fund-operations'
import { EMPTY, num, pct } from '@/lib/format'
import { disclosureDate, indicatorGroups, type FundResearch } from '@/lib/fund-research'
import type { DossierCharts } from '@/lib/product-api'
import { DetailTable, PeriodPicker, ResearchPanel, measure } from './fund-detail-ui'

const scopeLabels = {
  ASSET_MIXED_TYPE: '同类', GOLD_V5_ACTIVE_SAME_TRACK: '同赛道', GOLD_V5_ACTIVE_SEG: '细分组',
  GOLD_V5_PASSIVE_TRACE_INDEX: '同跟踪指数',
} as const
type Scope = keyof typeof scopeLabels
const periods: Record<string, string> = {
  oneWeek: '近1周', oneMonth: '近1月', threeMonth: '近3月', sixMonth: '近6月', thisYear: '今年以来',
  oneYear: '近1年', threeYear: '近3年', fiveYear: '近5年', establishment: '成立以来',
}
const asPercent = (raw?: string | number | null) => {
  const value = numeric(raw)
  return value == null ? null : value * 100
}

const detailViews = [{ value: 'returns', label: '业绩' }, { value: 'nav', label: '净值' }, { value: 'aip', label: '定投' }] as const

export function ReturnTables({ research, charts, nav }: { research?: FundResearch; charts?: DossierCharts; nav: ReactNode }) {
  const [view, setView] = useState<typeof detailViews[number]['value']>('returns')
  const id = useId()
  const [scope, setScope] = useState<Scope>('ASSET_MIXED_TYPE')
  const rankings = research?.facts.rankings ?? []
  const data = rankings.map(row => ({
    key: row.period,
    cells: [row.periodDesc || periods[row.period] || row.period, <PriceChange value={asPercent(row.yieldValue)}/>,
      measure(row.order?.[scope], 0), measure(row.count?.[scope], 0), row.orderLevelDesc?.[scope] ?? EMPTY],
  }))
  const flat = (charts?.returns ?? []).map(r => ({ key: r.periodKey,
    cells: [r.label || r.periodKey, <PriceChange value={numeric(r.pct)}/>, measure(r.rankNo, 0), measure(r.rankCount, 0), r.levelDesc || EMPTY] }))
  return <article aria-label="基金业绩明细" className="min-w-0 border-t border-border pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6">
    <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-1">
      <ViewTabs items={detailViews} value={view} onSelect={setView} label="业绩明细" panelId={id} size="lg" className="border-b-0"/>
      {view === 'returns' && <label className="flex items-center gap-2 text-xs text-(--ink-secondary)">排名范围
        <select value={scope} onChange={e => setScope(e.target.value as Scope)} className="min-h-10 rounded-md border border-border bg-popover px-2 text-sm text-foreground">
          {(Object.entries(scopeLabels) as [Scope, string][]).filter(([key]) => key !== 'GOLD_V5_PASSIVE_TRACE_INDEX' || rankings.some(r => r.count?.[key]))
            .map(([key, name]) => <option value={key} key={key}>{name}</option>)}
        </select>
      </label>}
    </header>
    <section id={id} role="tabpanel" aria-labelledby={id + '-' + view} tabIndex={0} className="mt-3 min-w-0 focus-visible:outline-ring">
      {view === 'returns' && <>
        <DetailTable title="区间排名" columns={['区间', '基金收益', '排名', '样本数', '分档']} align={[1, 2, 3]}
          rows={rankings.length ? data : scope === 'ASSET_MIXED_TYPE' ? flat : []}/>
      </>}
      {view === 'nav' && nav}
      {view === 'aip' && <>
        {research?.platformDate && <p className="mb-3 text-xs text-(--ink-secondary)">平台披露于 {research.platformDate}</p>}
        <DetailTable title="定投收益" columns={['区间', research?.facts.aipNames.fpaAipName || '普通定投', research?.facts.aipNames.smartAipName || '智能定投']}
          align={[1, 2]} rows={(research?.platform.aip ?? []).map((r, i) => ({
            key: String(i), cells: [r.title, <PriceChange value={asPercent(r.fpaYield)}/>, <PriceChange value={asPercent(r.smartYield)}/>],
          }))}/>
      </>}
    </section>
  </article>
}

function ResearchRatings({ indicators }: { indicators?: FundResearch['facts']['indicators'] }) {
  return <article aria-label="近1年投研评价" className="min-w-0 border-t border-border pt-4">
    <h2 className="mb-3 text-xl font-semibold tracking-tight">近1年投研评价</h2>
    <table className="block w-full border-collapse text-left text-sm md:table">
      <caption className="sr-only">投研评价各项指标、披露值与同类名次</caption>
      <thead className="hidden border-b border-border bg-foreground/3 text-xs text-(--ink-secondary) md:table-header-group">
        <tr>{['维度', '指标', '披露值', '同类排名 / 样本', '评价'].map((label,i) => <th key={label} scope="col" className={'px-3 py-2 font-medium ' + (i === 2 ? 'text-right' : '')}>{label}</th>)}</tr>
      </thead>
      {(Object.entries(indicatorGroups) as [keyof typeof indicatorGroups,string][]).map(([key, label]) => {
        const items = indicators?.[key] ?? []
        return <tbody key={key} className="block border-b border-border last:border-b-0 md:table-row-group">
          <tr className="block bg-primary/5 md:hidden"><th scope="rowgroup" className="block px-2 py-2 font-semibold text-primary">{label}</th></tr>
          {items.length ? items.map((r, i) => <tr key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-border/55 px-2 py-2.5 last:border-b-0 md:table-row md:even:bg-foreground/2">
            {i === 0 && <th scope="rowgroup" rowSpan={items.length} className="hidden w-1/6 border-r border-border/50 bg-primary/4 px-3 py-3 align-top font-semibold text-primary md:table-cell">{label}</th>}
            <th scope="row" className="min-w-0 text-left font-medium md:px-3 md:py-2.5">
              {r.title}<time className="mt-0.5 block text-xs font-normal text-(--ink-secondary)">{disclosureDate(r.updateDate)}</time>
            </th>
            <td className="figure text-right font-semibold md:px-3">{r.formatedValue ?? EMPTY}</td>
            <td className="figure col-span-2 text-xs text-(--ink-secondary) md:px-3 md:text-sm"><small className="mr-1 md:hidden">同类排名 / 样本</small>
              {r.rankNum == null && r.rankCnt == null ? EMPTY : measure(r.rankNum, 0) + ' / ' + measure(r.rankCnt, 0)}</td>
            <td className="col-span-2 text-xs leading-relaxed text-(--ink-secondary) md:max-w-72 md:px-3 md:py-2 md:text-sm">{[r.rankDescV2, r.rankPercentDesc].filter(Boolean).join(' · ') || EMPTY}</td>
          </tr>) : <tr className="block md:table-row"><th scope="rowgroup" className="hidden bg-primary/4 px-3 py-2 text-primary md:table-cell">{label}</th>
            <td colSpan={4} className="block px-3 py-2 text-sm text-(--ink-secondary) md:table-cell">暂无{label}记录</td></tr>}
        </tbody>
      })}
    </table>
  </article>
}

export function RiskPanels({ research }: { research?: FundResearch }) {
  const [picked, setPeriod] = useState<string>()
  const all = research?.drawdown ?? {}
  const options = Object.keys(periods).filter(key => !!all[key])
  const period = picked ?? (all.oneYear ? 'oneYear' : options[0])
  const row = all[period]
  const breakdown = useMemo(() => {
    // 平台回撤回包的纵轴是累计收益。先还原财富指数，再计算距区间内各历史峰值的跌幅。
    const path = (row?.points ?? []).map(p => ({ date: p.d, value: numeric(p.v) == null ? null : 1 + Number(p.v) }))
    const result = fundDrawdown(path)
    const points = (result?.points ?? []).map(p => ({ time: p.date, value: p.dd }))
    return { points, series: [{ key: 'drawdown', label: '距前期高点回撤', kind: 'area' as const, color: 'var(--primary)', values: points.map(p => p.value) }] }
  }, [row])
  const repairing = row?.recoverDesc?.includes('修复中')
  const nodes = [
    ['回撤起点', row?.beginDate], ['回撤低点', row?.bottomDate],
    [repairing ? '最近观察日' : '修复节点', row?.recoverDate], ['修复时间', row?.recoverDays != null ? row.recoverDays + ' 天' : row?.recoverDesc],
  ] as [string, string | null | undefined][]
  const rankRows = research?.facts.drawdownRanks ?? []
  return <>
    <section className="grid min-w-0 items-start gap-5 bg-popover p-3 sm:p-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-6">
      <section className="min-w-0"><ResearchPanel plain title="回撤走势" actions={options.length > 0 &&
        <PeriodPicker label="回撤区间" items={options.map(key => ({ key, name: periods[key] }))} value={period} onChange={setPeriod}/>}>
        {row?.maxDrawdownPct != null && <p className="mb-3 flex items-baseline gap-2"><strong className="figure text-3xl font-semibold">
          {num(Math.abs(Number(row.maxDrawdownPct)))}%</strong><small className="text-(--ink-secondary)">区间最大回撤</small></p>}
        {breakdown.points.length ? <TimeSeriesChart label="基金区间回撤曲线" {...breakdown} height={260} formatValue={pct} transitionKey={period}/>
          : <DataPlaceholder size="compact" title="暂无回撤曲线"/>}
      </ResearchPanel>
      <section aria-label="回撤与修复" className="mt-3 border-t border-border pt-3">
        <header className="mb-2 flex items-center gap-3"><h3 className="font-semibold">回撤与修复</h3>{row?.recoverDesc && <small className="text-(--ink-secondary)">{row.recoverDesc}</small>}</header>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{nodes.map(([label, value]) => <section key={label} className="min-w-0 border-l-2 border-primary/25 pl-2">
          <dt className="text-xs text-(--ink-secondary)">{label}</dt><dd className="figure mt-1 text-sm font-semibold">{value || '未披露'}</dd>
        </section>)}</dl>
      </section></section>
      <section className="min-w-0 border-t border-border pt-4 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-6"><ResearchPanel plain title="区间最大回撤与排名">
      <DetailTable title="回撤排名" columns={['区间', '最大回撤', '同类名次', '同类样本', '5A 名次', '5A 样本']} align={[1, 2, 3, 4, 5]}
        rows={rankRows.map(r => ({ key: r.period, cells: [r.periodDesc, measure(asPercent(r.maxDrawdown), 2, '%'),
          measure(r.similarRank?.rankNum, 0), measure(r.similarRank?.rankCnt, 0), measure(r.similarRank5A?.rankNum, 0), measure(r.similarRank5A?.rankCnt, 0)] }))}/>
      </ResearchPanel></section>
    </section>
    <ResearchRatings indicators={research?.facts.indicators}/>
  </>
}
