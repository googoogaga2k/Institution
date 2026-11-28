import { useState } from 'react'
import { Info } from 'lucide-react'
import { ValueBar } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { numeric } from '@/lib/fund-operations'
import type { FundResearch } from '@/lib/fund-research'
import type { DossierCharts } from '@/lib/product-api'
import { ResearchPanel, measure } from './fund-detail-ui'

const selectClass = 'min-h-10 rounded-md border border-border bg-card px-2 text-sm'
const sectors = ['科技', '制造', '资源', '其他', '金融', '消费', '医药']
const allocationRow = 'grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem] items-center gap-x-3'

function AllocationScale({ limit, diverging = false }: { limit: number; diverging?: boolean }) {
  return <div aria-hidden className={allocationRow + ' pb-1 text-[11px] text-ink-secondary'}>
    <div className="figure col-start-2 flex justify-between gap-1">
      <span>{diverging ? -limit : 0}%</span>{diverging && <span>0%</span>}<span>{limit}%</span>
    </div>
  </div>
}

export function AssetDistribution({ research, report }: { research?: FundResearch; report: string }) {
  const [basis, setBasis] = useState<'navPct' | 'assetPct'>('navPct')
  const assets = (research?.assetAllocations ?? []).filter(a => a.reportDate === report)
  const items = assets.map(asset => ({ name: asset.name, value: numeric(asset[basis]) }))
  const diverging = items.some(item => item.value != null && item.value < 0)
  const limit = Math.ceil(Math.max(100, ...items.map(item => Math.abs(item.value ?? 0))) / 25) * 25
  return <ResearchPanel plain title="资产分布" actions={<select aria-label="资产占比口径" value={basis} onChange={e => setBasis(e.target.value as typeof basis)} className={selectClass}>
    <option value="navPct">占基金净值</option><option value="assetPct">占总资产</option>
  </select>}>
    {items.some(item => item.value != null) ? <>
      <AllocationScale limit={limit} diverging={diverging}/>
      <dl className="divide-y divide-border/60">
        {items.map(({ name, value }) => <div key={name} className={allocationRow + ' py-2'}>
          <dt className="break-words text-sm font-medium">{name}</dt>
          <dd className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-3">
            <div className="min-w-0">{value != null && <ValueBar label={name + '占比'} value={value} max={limit} diverging={diverging} height={7}
              color={value < 0 ? 'var(--negative)' : 'var(--chart-1)'}/>}</div>
            <span className="figure text-right text-sm font-semibold">{measure(value, 2, '%')}</span>
          </dd>
        </div>)}
      </dl>
      {basis === 'navPct' && <details className="mt-1 w-fit max-w-full text-xs text-muted-foreground">
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5"><Info size={14}/>为什么占比之和有时超过 100%？</summary>
        <p className="max-w-md pb-2 leading-relaxed">比例以扣除负债后的基金净值为分母。切换到「占总资产」可以查看另一种口径。</p>
      </details>}
    </> : <DataPlaceholder size="compact" title="该报告期暂无资产分布披露"/>}
  </ResearchPanel>
}

function quarter(date: string) { return Number(date.slice(0, 4)) * 4 + Math.ceil(Number(date.slice(5, 7)) / 3) }
function trend(raw: string | null | undefined) {
  if (!raw) return ''
  return ({ '1': '上升', '-1': '下降', '0': '持平', up: '上升', down: '下降', flat: '持平' } as Record<string, string>)[raw.toLowerCase()] || raw
}

export function IndustryDistribution({ charts, research, report }: { charts?: DossierCharts; research?: FundResearch; report: string }) {
  const [picked, setClassification] = useState<'tianxiang' | 'regular'>()
  const rows = charts?.industries ?? []
  const raw = research?.platform.industryReport
  const dates = [...new Set([raw?.reportDate, ...rows.filter(r => sectors.includes(r.name)).map(r => r.reportDate)].filter((d): d is string => !!d))]
  // 天相披露为半年频率，季度选择只接受当期或紧邻的上一季，禁止引用未来数据。
  const date = dates.filter(d => d <= report && quarter(report) - quarter(d) <= 1).sort().at(-1)
  const filed = rows.filter(row => row.reportDate === report && !sectors.includes(row.name))
  const classification = picked ?? (date || !filed.length ? 'tianxiang' : 'regular')
  const disclosed = new Map<string, number | null>()
  if (raw?.reportDate && raw.reportDate === date) {
    for (const r of raw.data ?? []) if (r?.industryName) {
      const v = numeric(r.netWorthRatio)
      disclosed.set(r.industryName, v == null ? null : v * 100)
    }
  } else if (date) for (const r of rows.filter(r => r.reportDate === date && sectors.includes(r.name))) disclosed.set(r.name, numeric(r.ratio))
  const numbers = [...disclosed.values()]
  // 所有已披露比例的合计已到 100%（原始精度六位小数）时，剩余分类在两位百分比精度内为零。
  const complete = numbers.length > 0 && numbers.every((v): v is number => v != null && v >= 0) && Math.abs(numbers.reduce((n, v) => n + v, 0) - 100) < 0.001
  const display = classification === 'tianxiang' ? (disclosed.size ? [...new Set([...sectors, ...disclosed.keys()])].map(name => ({
    name, weight: disclosed.has(name) ? disclosed.get(name) ?? null : complete ? 0 : null, trend: '', derived: !disclosed.has(name) && complete,
  })) : []) : filed.map(row => ({ name: row.name, weight: numeric(row.ratio), trend: trend(row.trend), derived: false }))
  display.sort((a,b) => (b.weight ?? -1) - (a.weight ?? -1))
  const peak = Math.max(0, ...display.map(row => Math.abs(row.weight ?? 0))) || 1
  const step = 10 ** Math.floor(Math.log10(peak))
  const limit = Number((Math.ceil(peak / step) * step).toPrecision(8))
  const diverging = display.some(row => row.weight != null && row.weight < 0)
  const usedDate = classification === 'tianxiang' ? date : report
  const dateLabel = usedDate === report ? '数据截至 ' + report : '本季度沿用 ' + usedDate + ' 半年披露数据'
  const residual = display.filter(row => row.derived).map(row => row.name)
  return <ResearchPanel plain title="行业分布" actions={<select aria-label="行业分类" className={selectClass} value={classification} onChange={e => setClassification(e.target.value as typeof classification)}>
    <option value="tianxiang">天相分类</option><option value="regular">定期报告分类</option>
  </select>}>
    {display.length ? <>
      <AllocationScale limit={limit} diverging={diverging}/>
      <ol aria-label="行业占比排名" className="divide-y divide-border/60">{display.map(row => <li key={row.name} className={allocationRow + ' py-2 text-sm'}>
        <b className="min-w-0 break-words font-medium">{row.name}</b>
        <div className="min-w-0">{row.weight != null && <ValueBar label={row.name + '行业占比'} value={row.weight} max={limit} diverging={diverging} height={7}
          color={row.weight < 0 ? 'var(--negative)' : 'var(--chart-1)'}/>}</div>
        <strong title={row.derived ? '已披露占比合计为 100%，其余分类按两位小数显示' : undefined} className="figure whitespace-nowrap text-right font-medium">
          {measure(row.weight,2,'%')}{row.trend && <small className="ml-1 text-muted-foreground">{row.trend}</small>}
        </strong>
      </li>)}</ol>
      {residual.length ? <details className="mt-1.5 text-xs text-muted-foreground">
        <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1.5">{dateLabel}<Info size={13} aria-label="行业占比口径"/></summary>
        <p className="max-w-prose leading-relaxed">{disclosed.size} 个已披露行业的占比合计约 100%。{residual.join('、')}按剩余占比显示至小数点后两位。</p>
      </details> : <p className="mt-2 text-xs text-muted-foreground">{dateLabel}</p>}
    </> : <DataPlaceholder size="compact" title="该报告期暂无此分类的行业披露"/>}
  </ResearchPanel>
}
