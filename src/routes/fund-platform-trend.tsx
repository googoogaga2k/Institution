import { useMemo } from 'react'
import { InfoTip } from '@/components/ui/tooltip'
import type { UseQueryResult } from '@tanstack/react-query'
import { TimeSeriesChart, type ChartSeries } from '@/components/charts'
import { PlatformIcon } from '@/components/platform-icon'
import { DataPlaceholder } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { num } from '@/lib/format'
import type { FundPlatform, PlatformTrends } from '@/lib/peer-api'

export const fundTrendMetrics = {
  holders: { label: '持有人数', unit: '人', basis: '截至披露日持有该基金份额的投资者人数' },
  pageViews: { label: '浏览量', unit: '次', basis: '当日该基金产品页的浏览次数' },
  impressions: { label: '曝光量', unit: '次', basis: '当日平台展示该基金的次数' },
  repeatBuyers: { label: '复购人数', unit: '人', basis: '当日再次购买该基金的去重投资者人数' },
} as const
export type TrendMetric = keyof typeof fundTrendMetrics
const colors = ['var(--primary)', 'var(--chart-2)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-3)', 'var(--foreground)']
const shortDate = (day: string) => day.slice(5).replace('-', '/')
const number = (value: number) => num(value, 0)

export function TrendMetricSelector({ value, onChange }: { value: TrendMetric; onChange: (value: TrendMetric) => void }) {
  return <fieldset aria-label="经营趋势指标" className="flex flex-wrap items-center gap-1.5">
    <legend className="sr-only">经营趋势指标</legend>
    <span aria-hidden className="mr-2 text-xs font-semibold text-foreground/72">走势</span>
    {(Object.keys(fundTrendMetrics) as TrendMetric[]).map(key => <button type="button" key={key} aria-pressed={value === key}
      onClick={() => onChange(key)} title={fundTrendMetrics[key].basis}
      className="min-h-8 rounded-md border border-border bg-card px-3 py-1 text-xs font-medium text-foreground/72 transition-colors hover:bg-muted hover:text-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary">
      {fundTrendMetrics[key].label}
    </button>)}
    <InfoTip size="xsm" label="走势统计口径" content={fundTrendMetrics[value].basis + '。各平台独立统计，折线连接披露点。'}/>
  </fieldset>
}

export const isAntPlatform = (platform: FundPlatform) => platform.code === 'ant_finance' || platform.code === 'antfortune' || platform.code === 'ant_wealth'

export type FundTrendScope = {
  platforms: FundPlatform[]
  query: UseQueryResult<PlatformTrends, Error>
}
export function FundPlatformTrend({ code, metric, platforms, query, expanded = false }: FundTrendScope & { code: string; metric: TrendMetric; expanded?: boolean }) {
  const { label, unit } = fundTrendMetrics[metric]
  const { data } = query
  const chart = useMemo(() => {
    if (!data) return null
    const rows = data.rows.filter(row => row.code === code && row[metric] != null)
    const points = []
    for (let t = Date.parse(data.from); t <= Date.parse(data.through); t += 86400000) {
      points.push({ time: new Date(t).toISOString().slice(0,10), value: null })
    }
    const series: ChartSeries[] = []
    const latest = []
    for (const [index, platform] of platforms.entries()) {
      const reports = rows.filter(row => row.platformId === platform.id).sort((a,b) => a.date.localeCompare(b.date))
      const last = reports.at(-1)
      if (!last) continue
      const values = new Map(reports.map(row => [row.date, Number(row[metric])]))
      series.push({ key: platform.id, label: platform.name, kind: 'line', color: colors[index % colors.length],
        disclosedPoints: true, values: points.map(day => values.get(day.time) ?? null) })
      latest.push({ platform, date: last.date, value: Number(last[metric]), count: reports.length })
    }
    return { points, series, latest }
  }, [code, metric, data, platforms])
  const single = chart?.latest.length === 1 ? chart.latest[0] : undefined
  const title = label + ' · 近 30 日'
  const source = single?.platform ?? (platforms.length === 1 ? platforms[0] : null)
  return <section aria-label={code + ' 平台经营趋势'} className="min-w-0 border-t border-border/60 pt-3">
    <header className="mb-2 flex items-center justify-between gap-2">
      <h4 className={expanded ? 'text-sm font-semibold' : 'text-xs font-semibold'}>{title}</h4>
      {source && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><PlatformIcon name={source.name}/>{source.name}</span>}
    </header>
    {query.isError ? <section className="grid min-h-24 place-content-center"><button type="button" onClick={() => void query.refetch()} className="text-xs text-primary">重新加载经营趋势</button></section>
      : !chart || !data ? <Skeleton aria-label="正在加载经营趋势" className={expanded ? 'h-56' : 'h-24'}/>
      : !chart.series.length ? <section className={expanded ? 'grid min-h-48 place-content-center' : 'grid min-h-24 place-content-center'}><DataPlaceholder size={expanded ? 'panel' : 'compact'} title={'所选平台暂无' + label + '披露'}/></section>
      : <>
        {single && (!expanded || single.count === 1) && <p className="mb-1 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
          <span>{shortDate(single.date)} 披露{single.count === 1 && ' · 仅一期'}</span>
          <strong className="figure font-semibold text-primary">{number(single.value)} {unit}</strong>
        </p>}
        <TimeSeriesChart className="rounded-md bg-muted/40" key={metric} compact={!expanded} summary={!expanded} points={chart.points} series={chart.series} label={code + ' ' + title}
          height={expanded ? 220 : 62} formatValue={value => number(value) + (expanded ? ' ' + unit : '')}/>
        {!expanded && <footer className="flex justify-between border-t border-border/60 pt-1 text-xs figure text-muted-foreground">
          <time dateTime={data.from}>{shortDate(data.from)}</time><time dateTime={data.through}>{shortDate(data.through)}</time>
        </footer>}
      </>}
  </section>
}

export function PlatformMetricComparison({ code, metric, platforms, query }: FundTrendScope & { code: string; metric: TrendMetric }) {
  const { label, unit } = fundTrendMetrics[metric]
  const latest = new Map<string, { date: string; value: number }>()
  for (const row of query.data?.rows ?? []) {
    const value = row[metric]
    if (row.code !== code || value == null || (latest.get(row.platformId)?.date ?? '') >= row.date) continue
    latest.set(row.platformId, { date: row.date, value: Number(value) })
  }
  if (!query.isSuccess) return null
  const ordered = platforms.toSorted((a, b) => (latest.get(b.id)?.value ?? -1) - (latest.get(a.id)?.value ?? -1))
  return <section aria-label={'各平台' + label + '对比'} className="rounded-xl border border-border/75 p-4">
    <header className="mb-3 flex items-baseline justify-between gap-2"><h3 className="card-title-art">各平台{label}</h3>
      <small className="text-xs text-muted-foreground">近 30 日内最近披露</small></header>
    <table className="w-full table-fixed text-sm"><thead className="text-xs text-muted-foreground"><tr>
      <th scope="col" className="pb-2 text-left font-medium">平台</th><th scope="col" className="pb-2 text-right font-medium">{label}（{unit}）</th>
      <th scope="col" className="pb-2 text-right font-medium">披露日期</th></tr></thead>
      <tbody>{ordered.map(platform => {
        const point = latest.get(platform.id)
        return <tr key={platform.id} className="border-t border-border/60"><th scope="row" className="py-2.5 text-left font-medium">
          <span className="inline-flex items-center gap-2"><PlatformIcon name={platform.name}/>{platform.name}</span></th>
          <td className={'figure text-right ' + (point ? 'font-semibold' : 'text-muted-foreground')}>{point ? number(point.value) : '未披露'}</td>
          <td className="figure text-right text-xs text-muted-foreground">{point?.date ?? '—'}</td></tr>
      })}</tbody>
    </table>
  </section>
}
