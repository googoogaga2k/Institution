import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { TimeSeriesChart, ValueBar, type ChartSeries } from '@/components/charts'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { OperatingMatrix, panelClass } from '@/components/compare-workspace'
import { PlazaPlatformFilter } from '@/components/plaza-platform-filter'
import { PlatformIcon } from '@/components/platform-icon'
import { Segmented } from '@/components/segmented'
import { peerApi, peerKeys, type FundPlatform, type PlatformTrends } from '@/lib/peer-api'
import { num } from '@/lib/format'
import { fundTrendMetrics, isAntPlatform, TrendMetricSelector, type TrendMetric } from './fund-platform-trend'

type Fund = { code: string; name: string; color: string }
const dayMs = 86400000
const metrics = ['impressions', 'pageViews', 'holders', 'repeatBuyers'] as const
const windows = [{value: '7', label: '近 7 日'}, {value: '14', label: '近 14 日'}, {value: '30', label: '近 30 日'}]
const dayAt = (end: string, offset: number) => new Date(Date.parse(end) + offset * dayMs).toISOString().slice(0,10)

function PlatformPanel({ data, funds, platform, days, metric, onMetric }: {
  data: PlatformTrends; funds: Fund[]; platform: FundPlatform; days: number; metric: TrendMetric; onMetric: (metric:TrendMetric)=>void
}) {
  const dates = Array.from({length: days}, (_, i) => dayAt(data.through, i + 1 - days))
  const reports = funds.map(fund => data.rows.filter(p => p.code === fund.code && p.platformId === platform.id).sort((a,b) => a.date.localeCompare(b.date)))
  const columns = funds.map(fund => ({key: fund.code, title: <Link to="/fund/$code" params={{code:fund.code}} hash="channel-metrics" className="hover:text-primary">{fund.name}</Link>}))
  const rows = metrics.map(key => ({ label: fundTrendMetrics[key].label, select:()=>onMetric(key), selected:metric===key, hint: fundTrendMetrics[key].basis, cells: reports.map(all => {
    const points = all.filter(p => p.date >= dates[0] && p.date <= data.through && p[key] != null)
    const last = points.at(-1)
    if (!last) return <small className="text-muted-foreground">未披露</small>
    const dailySum = key === 'impressions' || key === 'pageViews'
    const value = dailySum ? points.reduce((sum,p) => sum + Number(p[key]),0) : Number(last[key])
    const previousEnd = dayAt(dates[0],-1)
    const previous = all.filter(p => p.date >= dayAt(dates[0],-days) && p.date <= previousEnd && p[key] != null)
    let detail = dailySum ? '已披露 ' + points.length + '/' + days + ' 天合计' : last.date + (key === 'repeatBuyers' ? ' 当日去重' : ' 快照')
    if (dailySum && points.length === days && previous.length === days) {
      const prev = previous.reduce((sum,p) => sum + Number(p[key]),0)
      if (prev > 0) detail += ' · 较前期 ' + ((value - prev) / prev * 100).toFixed(1) + '%'
    }
    if (key === 'holders' && last.date === data.through && previous.at(-1)?.date === previousEnd) {
      const diff = value - Number(previous.at(-1)?.holders)
      detail += ' · 净增 ' + num(diff,0) + ' 人'
    }
    return <><strong>{num(value,0)} {fundTrendMetrics[key].unit}</strong><small className="mt-1 block text-xs text-muted-foreground">{detail}</small></>
  })}))
  const series: ChartSeries[] = funds.map((fund,i) => {
    const byDate = new Map(reports[i].filter(p=>p[metric]!=null).map(p => [p.date,Number(p[metric])]))
    return { key:fund.code, label:fund.name, color:fund.color, kind:'line' as const, disclosedPoints:true, values:dates.map(day => byDate.get(day) ?? null) }
  }).filter(line => line.values.some(v => v !== null))
  const hasHistory = series.some(line => line.values.filter(v => v != null).length > 1)
  const snapshots = series.flatMap(line => {
    const index = line.values.findLastIndex(value => value != null)
    return index < 0 ? [] : [{...line, day:dates[index], value:Number(line.values[index])}]
  })
  const sameDay = snapshots.length > 0 && snapshots.every(point=>point.day===snapshots[0].day)
  const maximum = Math.max(0,...snapshots.map(p=>p.value))
  return <section className={panelClass} aria-label={platform.name + '经营对比'}>
    <header className="flex items-center gap-2"><PlatformIcon name={platform.name}/><h3 className="panel-title-art">{platform.name}</h3>
      <small className="figure ml-auto text-muted-foreground">{dates[0]} 至 {data.through}</small></header>
    <OperatingMatrix label={platform.name + '经营指标'} columns={columns} rows={rows}/>
    <h4 className="card-title-art">{fundTrendMetrics[metric].label}{!hasHistory && snapshots.length ? ' · 披露快照' : '走势'}</h4>
    <section className="grid min-h-44 items-center">{hasHistory ? <TimeSeriesChart points={dates.map(time => ({time,value:null}))} series={series}
      label={platform.name + fundTrendMetrics[metric].label} height={212} formatValue={v => num(v,0) + ' ' + fundTrendMetrics[metric].unit}/>
      : snapshots.length ? <ul className="space-y-4 rounded-xl bg-primary/3 p-4">{snapshots.map(point=><li key={point.key}>
        <p className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm"><span>{point.label}</span>
          <strong className="figure">{num(point.value,0)} {fundTrendMetrics[metric].unit}</strong></p>
        {sameDay && <ValueBar label={point.label+fundTrendMetrics[metric].label} value={point.value} max={maximum} color={point.color}/>}
        <small className="figure text-muted-foreground">{point.day} 披露</small></li>)}</ul>
      : <DataPlaceholder size="compact" title="所选期间暂无该指标披露"/>}</section>
  </section>
}

export function FundCompareOperations({ funds, selected, onSelect }: { funds: Fund[]; selected?: string; onSelect: (ids?:string) => void }) {
  const [metric,setMetric] = useState<TrendMetric>('holders')
  const [days,setDays] = useState('30')
  const codes = funds.map(fund => fund.code)
  const query = useQuery({ queryKey:[...peerKeys.platformTrends(codes),'previousPeriod'],queryFn:({signal})=>peerApi.platformTrends(codes,signal,true),enabled:codes.length>0 })
  if (query.isError) return <PanelFeedback title="平台经营日报加载失败" onRetry={() => void query.refetch()}/>
  if (!query.data) return <Skeleton className="h-72" aria-label="读取平台经营日报"/>
  const data = query.data
  const platforms = data.platforms
  const defaultPlatform = platforms.find(p => data.rows.some(r => r.platformId === p.id)) ?? platforms.find(isAntPlatform) ?? platforms[0]
  const value = selected === 'all' ? undefined : selected ?? defaultPlatform?.id
  const active = value ? platforms.filter(p => value.split(',').includes(p.id)) : platforms
  return <section className="space-y-4">
    <section className={panelClass}><header className="flex flex-wrap items-center justify-between gap-3"><h2 className="panel-title-art">平台经营</h2>
      <Segmented label="经营区间" value={days} options={windows} onChange={setDays}/></header>
      <PlazaPlatformFilter platforms={platforms} value={value} onChange={ids => onSelect(ids ?? 'all')}/>
      <TrendMetricSelector value={metric} onChange={setMetric}/>
    </section>
    {active.length ? active.map(platform => <PlatformPanel key={platform.id} data={data} funds={funds} platform={platform} days={Number(days)} metric={metric} onMetric={setMetric}/>)
      : <DataPlaceholder title="当前没有可对比的平台"/>}
  </section>
}
