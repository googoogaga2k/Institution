import { AnalyticalChart, TrendAreaChart } from '@/components/charts'
import { session } from '@/lib/session'
import { useId, useState } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { CreatorOperationList } from '@/components/creator-operation-list'
import type { Amount, CreatorDetail, CreatorPerformance, Operation } from '@/lib/creator-api'
import { EMPTY, num, pct, signed, tone, tradeYuan } from '@/lib/format'

const dimensions = [
  { key: 'profit', label: '盈利能力', metric: '近一年收益率', x: 0, y: -1 },
  { key: 'risk', label: '抗风险能力', metric: '近一年最大回撤', x: 0.866, y: 0.5 },
  { key: 'positive', label: '正收益概率', metric: '近一年正收益月份占比', x: -0.866, y: 0.5 },
] as const

export function CreatorPerformanceRadar({ data }: { data: CreatorPerformance | null }) {
  const axes = dimensions.map(d => ({name:d.label, max:100, value:data?.[d.key]?.radius == null ? null : Number(data[d.key]!.radius)}))
  return <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 py-2">
    {axes.some(a=>a.value!=null) && <section className="w-64 max-w-full"><AnalyticalChart label="平台披露的达人三维能力雷达图" data={{kind:'radar',axes}} height={160}/></section>}
    <dl className="grid min-w-40 gap-2 text-xs">{dimensions.map(({ key, metric }) => {
      const value = data?.[key]?.value
      return <div key={key} className="flex justify-between gap-4"><dt className="text-muted-foreground">{metric}</dt>
        <dd className="font-medium tabular">{value == null ? EMPTY : key === 'profit' ? pct(Number(value)) : num(Math.abs(Number(value))) + '%'}</dd></div>
    })}</dl>
  </div>
}

function FundName({ code, name }: { code: string | null; name: string | null }) {
  return code ? <DetailLink to="/fund/$code" params={{ code }} className="font-medium hover:underline">{name || code}</DetailLink> : <>{name || EMPTY}</>
}

function Money({ value }: { value: Amount | null }) {
  return <span className={tone(value == null ? null : Number(value))}>{value == null ? EMPTY : signed(Number(value))}</span>
}

export function Holdings({ profile, ownCodes, total }: { profile: CreatorDetail; ownCodes?: ReadonlySet<string>; total?: number | null }) {
  if (!profile.holdings.length) return <DataPlaceholder title="暂无观察持仓" />
  return <div className={total === undefined ? 'overflow-x-auto' : 'max-h-[25rem] overflow-auto'}>
    <p className="py-3 text-xs text-muted-foreground">{profile.holdings.length} 只基金{profile.holdingDate && ' · ' + profile.holdingDate}</p>
    <table className="w-full text-sm tabular"><thead className="sticky top-0 z-1 border-y border-border bg-card text-xs text-muted-foreground">
      <tr><th scope="col" className="py-2 text-left font-medium">基金名称</th>
        {ownCodes && <th scope="col" className="px-2 text-left font-medium">归属</th>}
        <th scope="col" className="text-right font-medium">金额 / 昨日收益（元）</th><th scope="col" className="text-right font-medium">持有收益（元）</th>{ownCodes && <th scope="col" className="pl-3 text-right font-medium">持仓占比</th>}</tr>
    </thead><tbody className="divide-y divide-border">{profile.holdings.map(row => <tr key={row.fundCode ?? row.fundName}>
      <td className="max-w-48 py-2.5 pr-2"><FundName code={row.fundCode} name={row.fundName} />
        {ownCodes && <small className="block text-(--plaza-subtle)">{row.fundCode}</small>}</td>
      {ownCodes && <td className="px-2 text-xs whitespace-nowrap">{row.fundCode && ownCodes.has(row.fundCode) ? <b className="rounded-md bg-primary/8 px-2 py-1 text-primary">本公司</b> : row.fundCode ? '其他' : EMPTY}</td>}
      <td className="whitespace-nowrap py-2 text-right"><div>{row.amount == null ? EMPTY : num(Number(row.amount))}</div><small><Money value={row.dayProfit} /></small></td>
      <td className="pl-2 text-right"><Money value={row.holdProfit} /></td>
      {ownCodes && <td className="pl-3 text-right">{total && total > 0 && row.amount != null ? num(Number(row.amount) / total * 100, 1) + '%' : EMPTY}</td>}
    </tr>)}</tbody></table>
  </div>
}

function Footprints({ rows, through }: { rows: Operation[]; through: string | null }) {
  if (!rows.length) return <DataPlaceholder title="近 30 天暂无已采集操作" />
  return <section aria-label="近 30 天操作">
    <p className="pt-3 text-xs text-muted-foreground">近 30 天 · {rows.length} 条{through && ' · 截至 ' + through}</p>
    <CreatorOperationList rows={rows} through={through} />
  </section>
}

export function CreatorProfileContent({ profile, initialTab = 'holdings' }: {
  profile: CreatorDetail; initialTab?: 'holdings' | 'footprints'
}) {
  const [tab, setTab] = useState(initialTab)
  const panelId = useId()
  const [onlyOwn, setOnlyOwn] = useState(true)
  const ownCodes = new Set(session.get()?.account.productCodes ?? [])
  const owned = profile.holdings.filter(h => h.fundCode && ownCodes.has(h.fundCode))
  const total = owned.reduce((sum, row) => sum + Number(row.amount), 0)
  const card = 'rounded-lg border border-border bg-card'
  return <div className="@container grid min-w-0 gap-3">
    <dl className={card + ' grid grid-cols-3 divide-x divide-border py-4'}>
      {[
        ['粉丝', profile.fans == null ? EMPTY : num(Number(profile.fans), 0)],
        ['本公司持仓', profile.holdingDate ? tradeYuan(total) : EMPTY],
        ['持有本公司份额', profile.holdingDate ? owned.length + ' 只' : EMPTY],
      ].map(([label, value]) => <div key={label} className="min-w-0 px-3 sm:px-4"><dt className="text-xs text-foreground/72">{label}</dt>
        <dd className="mt-1 text-lg font-semibold tracking-tight tabular text-foreground sm:text-2xl">{value}</dd></div>)}
    </dl>
    <section className={card + ' min-w-0 px-4 pb-3 pt-1.5'} id="creator-holdings">
      <ViewTabs value={tab} onSelect={setTab} label="达人持仓与操作" panelId={panelId}
        items={[{ value: 'holdings', label: 'TA的持有' }, { value: 'footprints', label: '操作' }]} />
      <ViewTabPanel id={panelId} value={tab}>
      {tab === 'holdings' ? <><button type="button" aria-pressed={onlyOwn} onClick={() => setOnlyOwn(v => !v)} className="my-3 inline-flex min-h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground/72 transition-colors hover:bg-muted hover:text-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary">只看本公司持仓</button><Holdings profile={onlyOwn ? {...profile, holdings:owned} : profile}/></> : <Footprints rows={profile.footprints ?? []} through={profile.footprintThrough} />}
      </ViewTabPanel>
    </section>
    <details className={card+' p-4'}><summary className="cursor-pointer text-sm font-medium">个人业绩资料</summary>
      <CreatorPerformancePanels profile={profile} />
    </details>
  </div>
}

export function CreatorPerformancePanels({ profile }: { profile: CreatorDetail }) {
  const perf = profile.performance
  const panel = 'min-w-0 rounded-2xl border border-border/75 bg-(--plaza-panel) p-4 sm:p-5'
  return <section aria-label="收益与能力" className="grid items-start gap-4 @min-[52rem]:grid-cols-3">
    <article className={panel + ' @min-[52rem]:col-span-2'}>
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-base font-bold">实盘累计收益走势</h2>
        {perf?.curve?.length ? <small className="text-(--plaza-subtle)">{perf.curve[0].time} 至 {perf.curve.at(-1)?.time}</small> : null}</header>
      {perf?.curve?.length ? <TrendAreaChart data={perf.curve.map(point => ({ ...point, value: Number(point.value) }))} label="达人累计收益率" color="var(--primary)" formatValue={pct} height={210} /> : <DataPlaceholder title="暂无已采集收益曲线" />}
    </article>
    <article className={panel}><header className="flex items-baseline justify-between gap-2"><h2 className="text-base font-bold">投研能力画像</h2>
      <small className="text-(--plaza-subtle)">{profile.performanceDate}</small></header>
      {perf && dimensions.some(({ key }) => perf[key]?.radius != null || perf[key]?.value != null) ? <CreatorPerformanceRadar data={perf} /> : <DataPlaceholder title="暂无平台能力数据" />}
    </article>
  </section>
}
