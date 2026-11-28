import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCollectedRun } from '@/components/collected-data-panel'
import { PanelFeedback } from '@/components/data-state'
import { PlatformIcon, platformLabel } from '@/components/platform-icon'
import { num } from '@/lib/format'
import { peerApi, peerKeys } from '@/lib/peer-api'
import type { DossierCharts } from '@/lib/product-api'

const attentionMetrics = [
  { key: 'subscriptionUserCnt', title: '自选人数', label: null },
  { key: 'tradeUserCnt', title: '交易人数', label: null },
  { key: 'visitMonthUserCnt', title: '本月浏览人数', label: /本月.*浏览|浏览.*本月/ },
  { key: 'visitWeekUserCnt', title: '本周浏览人数', label: /本周.*浏览|浏览.*本周/ },
  { key: 'searchMonthUserCnt', title: '本月搜索人数', label: /本月.*搜索|搜索.*本月/ },
] as const
const dailyMetrics = [
  { key: 'impressions', title: '曝光量', unit: '次' },
  { key: 'repeatBuyers', title: '复购人数', unit: '人' },
] as const
const note = 'text-xs text-muted-foreground'
const calendarDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
})

function MetricRow({ title, value, source }: { title: string; value: string; source?: string }) {
  return <tr className="border-t border-border">
    <th scope="row" className="px-3 py-2 text-left font-medium">{title}</th>
    <td className="figure px-3 py-2">{value}</td>
    <td className={'px-3 py-2 ' + note}>{source}</td>
  </tr>
}

export function FundChannelAudience({ code, charts, loading, failed, children }: {
  code: string; charts?: DossierCharts | null; loading: boolean; failed: boolean; children: ReactNode
}) {
  const [platformId, setPlatformId] = useState('')
  const collection = useCollectedRun('funds', code).data
  const query = useQuery({ queryKey: peerKeys.platformTrends([code]), queryFn: ({ signal }) => peerApi.platformTrends([code], signal), staleTime: 60_000 })
  const reports = (query.data?.rows ?? []).filter(r => r.code === code).sort((a, b) => b.date.localeCompare(a.date))
  const platforms = query.data?.platforms ?? []
  const active = platforms.find(p => p.id === platformId)
  const scopedPlatforms = active ? [active] : platforms
  const scopedReports = reports.filter(r => !active || r.platformId === active.id)
  const includesAnt = !active || platformLabel(active.name) === '蚂蚁财富'
  const attention = includesAnt ? charts?.operatingMeta?.attention : undefined
  const labels = includesAnt ? charts?.operatingMeta?.labels ?? [] : []
  const attentionUnavailable = !includesAnt ? '未披露' : loading ? '…' : failed ? '读取失败' : '未披露'
  const holderUnavailable = query.isPending ? '…' : query.isError ? '读取失败' : attentionUnavailable
  const holders = scopedPlatforms.flatMap(platform => {
    if (attention?.holdingUserCnt != null && platformLabel(platform.name) === '蚂蚁财富') return []
    const row = scopedReports.find(r => r.platformId === platform.id && r.holders != null)
    return row?.holders != null ? [{ name: platform.name, date: row.date, holders: row.holders }] : []
  })
  if (attention?.holdingUserCnt != null) {
    holders.push({ name: '蚂蚁财富', date: attention.capturedAt, holders: attention.holdingUserCnt })
  }
  holders.sort((a, b) => b.holders - a.holders)
  const holderTotal = holders.reduce((total, row) => total + row.holders, 0)
  const holderNote = holders.length > 1 ? '已披露平台合计（未跨平台去重）'
    : holders.length === 1 ? holders[0].name + ' · ' + holders[0].date : active?.name

  return <section id="channel-metrics" aria-labelledby="fund-basics-title" className="min-w-0 scroll-mt-16 space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="fund-basics-title" className="panel-title-art">平台经营数据</h2>
      {platforms.length > 0 && <label className="flex items-center gap-2 text-xs text-muted-foreground">
        渠道平台 {active && <PlatformIcon name={active.name}/>}
        <select className="rounded-md border border-border bg-card px-2 py-1.5 text-foreground" value={active?.id ?? ''} onChange={e => setPlatformId(e.target.value)}>
          <option value="">全部平台</option>
          {platforms.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
    </header>
    <table className="w-full text-left text-sm">
      <caption className="sr-only">基金运营数据</caption>
      <thead className="bg-muted text-xs"><tr>
        <th scope="col" className="px-3 py-2">指标</th>
        <th scope="col" className="px-3 py-2">披露值</th>
        <th scope="col" className="px-3 py-2">来源与口径</th>
      </tr></thead>
      <tbody>
        <MetricRow title="持有人数" value={holders.length ? num(holderTotal, 0) + ' 人' : holderUnavailable} source={holderNote} />
        {attentionMetrics.map(m => {
          const count = attention?.[m.key]
          const collectedDisclosure = includesAnt && m.key === 'visitMonthUserCnt' ? collection?.monthlyBrowseText : null
          const disclosed = collectedDisclosure || (m.label && labels.find(label => m.label?.test(label)))
          const date = collectedDisclosure && collection?.finishedAt ? calendarDate.format(new Date(collection.finishedAt))
            : disclosed ? charts?.captureDate : attention?.capturedAt
          return <MetricRow key={m.key} title={m.title}
            value={disclosed || (count == null ? attentionUnavailable : num(count, 0) + ' 人')}
            source={disclosed || count != null ? ['蚂蚁财富', date].filter(Boolean).join(' · ') : undefined} />
        })}
        {dailyMetrics.map(m => {
          const report = scopedReports.find(r => r[m.key] != null)
          if (!report) return null
          const sameDay = scopedReports.filter(r => r.date === report.date && r[m.key] != null)
          const total = sameDay.reduce((sum, r) => sum + (r[m.key] ?? 0), 0)
          const source = sameDay.length > 1 ? '已披露平台合计' : platforms.find(p => p.id === report.platformId)?.name
          return <MetricRow key={m.key} title={m.title} value={num(total, 0) + ' ' + m.unit}
            source={[source, report.date].filter(Boolean).join(' · ')} />
        })}
        {children}
      </tbody>
    </table>
    {query.isError && <PanelFeedback title="平台经营数据读取失败" onRetry={() => void query.refetch()}/>}
    {!active && holders.length > 1 && <details className="rounded-lg bg-muted/45 px-3 py-2">
        <summary className="cursor-pointer text-sm font-medium">各平台持有人数</summary>
        <ul className="mt-2 space-y-2">{holders.map(h => <li key={h.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="inline-flex min-w-24 items-center gap-2"><PlatformIcon name={h.name}/>{h.name}</span>
          <b className="figure">{num(h.holders, 0)} 人</b>
        </li>)}</ul>
      </details>}
  </section>
}
