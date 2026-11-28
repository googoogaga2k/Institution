import { useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { PersonAvatar } from '@/components/person-avatar'
import { fundManagers } from './fund-manager'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { DataPlaceholder } from '@/components/data-state'
import { Sparkline, TimeSeriesChart, type ChartSeries } from '@/components/charts'
import { PriceChange } from '@/components/price-change'
import { EMPTY, pct } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import type { Dossier, DossierCharts, NavSeries } from '@/lib/product-api'
import { boardTagNames, disclosureDate, type FundResearch } from '@/lib/fund-research'
import { DetailTable, PeriodPicker, ResearchPanel, measure, sourceAction } from './fund-detail-ui'

const periods = [
  { key: 'oneMonth', name: '近1月' }, { key: 'threeMonth', name: '近3月' },
  { key: 'sixMonth', name: '近6月' }, { key: 'oneYear', name: '近1年' }, { key: 'threeYear', name: '近3年' },
]
const lineColors = ['var(--primary)', 'var(--chart-2)', 'var(--ink-secondary)', 'var(--chart-5)']
const returnKeys: Record<string, string> = { oneMonth: 'lastMonth', threeMonth: 'lastQuarter', sixMonth: 'lastHalfYear', oneYear: 'lastYear', threeYear: 'yield3Year' }
const dateRange = (from?: string, until?: string) => from && until ? from + ' 至 ' + until : ''
const compactPeople = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 })

function audienceMetric(label: string, count: number | null | undefined, disclosure?: string, preferDisclosure = false) {
  const threshold = disclosure?.match(/(?:超过|超|约|近)?\s*[\d,.]+\s*(?:万|亿)?\s*人/)?.[0]?.replace(/\s+/g, '')
  const useDisclosure = count == null || (preferDisclosure && !!threshold)
  return {
    label,
    value: useDisclosure ? threshold ?? EMPTY : compactPeople.format(count) + '人',
    title: useDisclosure ? disclosure : measure(count, 0, ' 人'),
  }
}

export function FundMasthead({ dossier, own, charts, research, nav, actions, commissions, browse, openManager }: {
  dossier: Dossier; own: boolean; charts?: DossierCharts; research?: FundResearch; nav?: NavSeries; actions: ReactNode; commissions?: ReactNode; browse?: string | null; openManager: () => void
}) {
  const last = nav?.points.at(-1)
  const annual = charts?.returns.find(row => row.periodKey === 'lastYear')
  const since = charts?.returns.find(row => row.periodKey === 'sinceEstablishment')
  const identity = research?.facts.identity
  const company = dossier.company || identity?.companyName
  const attention = charts?.operatingMeta?.attention
  const labels = [...new Set([...(charts?.operatingMeta?.labels ?? []), ...boardTagNames(research, 'hotTags')])]
  const disclosed = (pattern: RegExp) => labels.find(label => pattern.test(label))
  const metrics: Array<{ label: string; value: ReactNode; title?: string; unit?: string | false; sparkline?: boolean }> = [
    audienceMetric('持有人数', attention?.holdingUserCnt, disclosed(/人持有/)),
    audienceMetric('自选人数', attention?.subscriptionUserCnt, disclosed(/人自选/)),
    audienceMetric('本月浏览人数', attention?.visitMonthUserCnt, browse || disclosed(/本月.*浏览/), true),
    audienceMetric('本周浏览人数', attention?.visitWeekUserCnt, disclosed(/本周.*浏览/), true),
    audienceMetric('本月搜索人数', attention?.searchMonthUserCnt, disclosed(/本月.*搜索/), true),
    { label: '近1年涨跌幅', value: <PriceChange value={numeric(annual?.pct)}/> },
    { label: '成立以来涨跌幅', value: <PriceChange value={numeric(since?.pct)}/> },
    { label: '日涨跌幅', value: <PriceChange value={numeric(last?.dailyPct)}/> },
    { label: '净值', value: measure(last?.unitNav, 4), unit: last?.unitNav != null && '元', sparkline: true },
  ]
  const navTrail = useMemo(() => (nav?.points ?? []).slice(-30), [nav])
  const managers = fundManagers(research, charts?.profile)
  const manager = managers[0]
  const facts = research?.facts
  const industry = facts?.relatedPlate.plateName || identity?.industryDesc
  const topics = [...new Set([...(charts?.operatingMeta?.topics ?? []), ...(facts?.topics ?? []).map(t => t.name),
    ...boardTagNames(research, 'investTags'), ...(charts?.operatingMeta?.labels ?? [])]
    .map(value => value?.trim()).filter((value): value is string => !!value && value !== industry?.trim() &&
      !/人(?:浏览|搜索|自选|持有)|^本基金是|^(?:已持有|已自选|浏览过)$/.test(value)))]
  return <header id="fund-masthead" aria-label="基金概况" className="min-w-0">
    <section className="grid min-w-0 items-center gap-y-2 py-2 md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-6
      lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_auto] xl:gap-x-8 xl:py-3">
      <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-(--ink-secondary) md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-1">
        <b className="figure rounded bg-primary/8 px-2 py-1 font-semibold tracking-wide text-primary">{dossier.code}.OF</b>
        {own && <strong className="text-primary">本公司基金</strong>}
        {[identity?.fundTypeName || dossier.fundType, facts?.issue.riskEvaluationName || charts?.profile?.riskLevel].filter(Boolean).join(' · ')}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-2 lg:flex-nowrap">
        <h1 className="min-w-0 break-words text-3xl font-semibold leading-[1.15] tracking-tight xl:text-[2.5rem]">{dossier.name || dossier.code}</h1>
        {commissions}
      </div>
      <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-(--ink-secondary) md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3">
        {company && <DetailLink to="/company/$owner" params={{ owner: company }} aria-label={company + '公司档案'}
          className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-primary"><FundCompanyIdentity name={company.replace(/基金管理(?:股份有限公司|有限责任公司|有限公司)$/, '基金')}/></DetailLink>}
        {identity?.establishmentDate && <small className="figure">{disclosureDate(identity.establishmentDate)} 成立</small>}
      </p>
      {!!(topics.length || industry) && <dl id="fund-market-context" aria-label="主题与行业" className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 border-y border-border/70 py-2.5 text-xs sm:text-sm md:col-span-2 lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:gap-y-2 lg:border-y-0 lg:border-l lg:py-1 lg:pl-5 xl:pl-6">
        <dt className="text-xs text-(--ink-secondary)">关联主题</dt>
        <dd className="min-w-0 break-words font-medium leading-relaxed">{topics.join('、') || EMPTY}</dd>
        <dt className="text-xs text-(--ink-secondary)">行业</dt>
        <dd className="min-w-0 break-words font-medium leading-relaxed">{industry || EMPTY}</dd>
      </dl>}
      {manager && <button type="button" aria-haspopup="dialog" aria-label={'查看基金经理详情，' + managers.map(m => m.name).join('、')} onClick={openManager}
        className="group flex min-h-10 min-w-0 items-center gap-2 justify-self-start rounded-lg text-left transition-colors hover:text-primary focus-visible:outline-ring md:col-start-1 md:row-start-5 lg:col-start-3 lg:row-start-3 lg:justify-self-end">
        <i className="shrink-0 not-italic [&>img]:size-9 [&>img]:rounded-md [&>img]:object-contain [&>span]:size-9"><PersonAvatar key={manager.picture || manager.name} name={manager.name} src={manager.picture}/></i>
        <span className="min-w-0"><b className="block text-sm font-semibold"><small className="mr-1.5 font-normal text-(--ink-secondary)">基金经理</small>{manager.name}{managers.length > 1 && ' 等' + managers.length + '位'}</b>
          {manager.brief && <small className="block max-w-56 truncate text-xs leading-snug text-(--ink-secondary)">{manager.brief}</small>}</span><ChevronRight size={14} aria-hidden className="shrink-0 text-ink-tertiary"/>
      </button>}
      {actions}
    </section>
    <dl aria-label="基金核心指标" className="mt-2 grid grid-cols-3 overflow-hidden rounded-xl border border-border bg-popover sm:mt-3 lg:grid-cols-9">
      {metrics.map((metric,i) => <section key={metric.label} className={'relative min-w-0 px-2.5 py-2.5 sm:px-4 lg:px-3 lg:py-3 2xl:px-5 ' +
        (i > 4 ? 'bg-primary/4 ' : '') + (i > 2 ? 'border-t border-border/70 lg:border-t-0 ' : '') +
        (i % 3 !== 0 ? 'border-l border-border/55 lg:border-l-0 ' : '') + (i === 5 || i === 8 ? 'lg:border-l lg:border-border ' : '')}>
        <dt className="text-xs font-medium text-(--ink-secondary)">{metric.label}</dt>
        <dd title={metric.title} className={'figure mt-1 truncate font-semibold leading-snug ' + (i <= 4 ? 'text-sm xl:text-lg' : 'text-base xl:text-xl')}>
          {metric.value}{metric.unit && <small className="ml-1 text-xs font-normal text-(--ink-secondary)">{metric.unit}</small>}
        </dd>
        {metric.sparkline && navTrail.some(p => numeric(p.unitNav) != null) && navTrail.length > 1 && <aside className="pointer-events-none absolute right-4 top-2 hidden w-12 2xl:block">
          <Sparkline data={navTrail.map(p => numeric(p.unitNav))} labels={navTrail.map(p => p.date)} label={'最近 ' + navTrail.length + ' 个净值日走势'} color="var(--primary)" height={16}/>
        </aside>}
      </section>)}
    </dl>
  </header>
}

export function PerformancePanel({ research, charts, openProfile }: { research?: FundResearch; charts?: DossierCharts; openProfile: () => void }) {
  const [picked, setPeriod] = useState<string>()
  const available = research?.performance
  const period = picked ?? (available?.oneYear?.length ? 'oneYear' : periods.find(p => available?.[p.key]?.length)?.key ?? 'oneYear')
  const raw = available?.[period]
  const { points, series, fundLine, comparisonReturns } = useMemo(() => {
    const lines = [...(raw ?? [])].sort((a, b) => {
      const order = (type: string) => type === 'FUND' ? 0 : ['FUND_TYPE', 'FUND_TYPE_AVG'].includes(type) ? 1 : 2
      return order(a.type) - order(b.type)
    })
    const dates = [...new Set(lines.flatMap(l => l.points.map(p => p.d)))].sort()
    const series = lines.map((l, index): ChartSeries => {
      const lookup = new Map(l.points.map(p => [p.d, numeric(p.v)]))
      return { key: l.key, label: l.name, kind: l.type === 'FUND' ? 'area' : 'line', color: lineColors[index % lineColors.length],
        dashed: index > 1, values: dates.map(d => { const v = lookup.get(d); return v == null ? null : v * 100 }) }
    })
    const fundIndex = lines.findIndex(l => l.type === 'FUND')
    const last = dates.at(-1)
    return { points: dates.map((time, i) => ({ time, value: series[fundIndex]?.values[i] ?? null })), series, fundLine: lines[fundIndex],
      comparisonReturns: lines.filter(l => l.type !== 'FUND').map(l => ({ key: l.key, name: l.name, value: numeric(l.points.findLast(p => p.d === last)?.v) })) }
  }, [raw])
  const reported = charts?.returns.find(row => row.periodKey === returnKeys[period])
  const latestReturn = numeric(fundLine?.points.at(-1)?.v)
  const start = points[0]?.time, end = points.at(-1)?.time
  const actual = dateRange(start, end)
  return <ResearchPanel plain title="收益走势" meta={actual || '区间累计收益'} actions={<PeriodPicker label="收益区间" items={periods} value={period} onChange={setPeriod}/>}>
    {points.length > 0 ? <>
      <dl className="mb-4 flex flex-wrap items-end gap-x-5 gap-y-2 sm:gap-x-9">
        <section><dt className="mb-1 flex items-center gap-1.5 text-xs text-(--ink-secondary)"><i aria-hidden className="h-0.5 w-3 rounded bg-primary"/>本基金</dt><dd className="figure text-2xl font-semibold leading-tight tracking-tight sm:text-3xl"><PriceChange value={latestReturn == null ? null : latestReturn * 100}/></dd></section>
        {comparisonReturns.map((line, i) => <section key={line.key}><dt className="mb-1 flex items-center gap-1.5 text-xs text-(--ink-secondary)"><i aria-hidden className={'h-0 w-3 border-t-2 ' + (i === 0 ? 'border-chart-2' : i === 1 ? 'border-dashed border-ink-secondary' : 'border-dashed border-chart-5')}/>{line.name}</dt>
          <dd className="figure text-base font-medium sm:text-lg"><PriceChange value={line.value == null ? null : line.value * 100}/></dd></section>)}
      </dl>
      <TimeSeriesChart label="本基金、同类与比较指数收益走势" points={points} series={series} height={296} dashboard
        formatValue={pct} transitionKey={period} zoom />
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-x-3 border-t border-border pt-1">
        {reported && <small className="text-(--ink-secondary)">{reported.label}同类排名 {measure(reported.rankNo, 0)} / {measure(reported.rankCount, 0)}
          {reported.levelDesc ? ' · ' + reported.levelDesc : ''}</small>}
        {charts?.profile?.benchmark && <button onClick={openProfile} className={sourceAction}>查看合同业绩比较基准 <ArrowRight size={14}/></button>}
      </footer>
    </> : <DataPlaceholder title="该区间暂无已披露的收益曲线"/>}
  </ResearchPanel>
}

export function NavHistory({ nav }: { nav?: NavSeries }) {
  const points = [...(nav?.points ?? [])].reverse()
  return <>
    <p className="mb-3 text-xs text-(--ink-secondary)">{[points.length + ' 条记录', dateRange(points.at(-1)?.date, points[0]?.date)].filter(Boolean).join(' · ')}</p>
    <DetailTable title="历史日净值" columns={['净值日期', '单位净值（元）', '累计净值（元）', '日涨跌幅']} align={[1, 2, 3]} pageSize={10}
      rows={points.map(p => ({ key: p.date, cells: [<time>{p.date}</time>, measure(p.unitNav, 4), measure(p.value, 4), <PriceChange value={numeric(p.dailyPct)}/>] }))}/>
  </>
}

