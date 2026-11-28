import { useCreatorPortraits } from '@/lib/creator-portraits'
import { useState } from 'react'
import { CreatorIdentity } from '@/components/creator-identity'
import { Layers3, UsersRound, Wallet } from 'lucide-react'
import { MetricCard, DialogMetricStrip } from '@/components/metric-strip'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { AnalyticalChart, ValueBar } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { Segmented } from '@/components/segmented'
import type { HoldingSummary } from '@/lib/product-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { num, tradeYuan } from '@/lib/format'

export function ObservedHolderList({ data }: { data: HoldingSummary }) {
  const portraits = useCreatorPortraits(data.holders.map(row => row.id))
  if (!data.holders.length) return <DataPlaceholder title="暂无已观察到的本公司持仓达人"/>
  const total = data.amount == null ? null : Number(data.amount)
  const ranked = data.holders.toSorted((a,b) => Number(b.amount)-Number(a.amount))
  return <section className="space-y-5">
    <DialogMetricStrip label="持仓范围">
      <MetricCard icon={<Wallet/>} label="本公司已观察持仓（元）" value={num(total,2)}/>
      <MetricCard icon={<UsersRound/>} label="持仓达人（人）" value={num(data.holderCount,0)}/>
      <MetricCard icon={<Layers3/>} label="涉及本公司份额（个）" value={num(data.funds.length,0)}/>
    </DialogMetricStrip>
    <header className="flex items-baseline justify-between gap-2">
      <h3 className="font-semibold">达人持仓明细</h3><small className="text-muted-foreground">按本公司持仓金额降序</small>
    </header>
    <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
      {ranked.map(h => {
        const amount = h.amount == null ? null : Number(h.amount)
        const share = total != null && total > 0 && amount != null ? amount / total : null
        const fans = disclosedFans(h.fans)
        return <li key={h.id} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
          <header className="border-b border-border bg-muted p-4">
            <CreatorIdentity id={h.id} name={h.name} avatar={portraits[h.id]} subtitle={h.platforms.join(' · ')}/>
            <dl className="mt-4 grid grid-cols-[3fr_2fr] gap-3 text-xs text-muted-foreground">
              <section><dt>本公司持仓（元）</dt><dd className="mt-1 text-xl font-semibold tracking-tight text-foreground tabular-nums">{num(amount,2)}</dd></section>
              <section><dt>粉丝（人）</dt><dd className="mt-1 text-xl font-semibold tracking-tight text-foreground tabular-nums">{fans == null ? h.fans || '—' : num(fans,0)}</dd></section>
            </dl>
            {share != null && <section className="mt-3 space-y-1.5">
              <p className="flex justify-between text-xs text-muted-foreground">占本公司已观察持仓<data value={share}>{num(share*100,1)}%</data></p>
              <ValueBar label="占本公司已观察持仓" value={share} max={1}/>
            </section>}
          </header>
          <section className="p-4">
            <h4 className="mb-2 text-xs font-medium text-muted-foreground">持有本公司份额 · {h.funds.length} 个</h4>
            <ul className="max-h-56 divide-y divide-border overflow-y-auto">{h.funds.map(f => <li key={f.id} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-1.5 text-sm">
              <DetailLink to="/fund/$code" params={{code:f.id}} className="min-w-0 break-words hover:text-primary hover:underline">{f.name || f.id}</DetailLink>
              {h.funds.length>1 && <data className="shrink-0 tabular-nums" value={String(f.amount)}>{num(Number(f.amount),2)} 元</data>}
            </li>)}</ul>
          </section>
        </li>
      })}
    </ul>
  </section>
}

export function ObservedHoldingChart({ data }: { data: HoldingSummary }) {
  const [by,setBy] = useState<'creator'|'fund'>('creator')
  const rows = (by === 'creator' ? data.holders : data.funds).filter(r => Number(r.amount)>0).toSorted((a,b)=>Number(b.amount)-Number(a.amount))
  const max = Number(rows[0]?.amount)
  return <section className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <section><h2 className="font-semibold">本公司已观察持仓分布</h2>
        <p className="mt-1 text-xs text-muted-foreground">{data.date ? '持仓快照 · '+data.date : '暂无持仓快照'}</p></section>
      <Segmented label="持仓分布维度" options={[{value:'creator',label:'按达人'},{value:'fund',label:'按基金'}]} value={by} onChange={setBy}/>
    </header>
    {rows.length ? <>
      <p className="text-2xl font-semibold tabular-nums">{tradeYuan(data.amount == null ? null : Number(data.amount))}<small className="ml-2 text-xs font-normal text-muted-foreground">已观察总市值</small></p>
      <ol className="space-y-4">{rows.slice(0,6).map(row => {
        const amount = Number(row.amount)
        const name = by === 'creator' ? creatorDisplayName(row.name,row.id) : row.name || row.id
        return <li key={row.id} className="space-y-1.5">
          <header className="flex items-baseline justify-between gap-2 text-sm">
            {by === 'creator' ? <DetailLink to="/creators/$creatorId" params={{creatorId:row.id}} className="truncate hover:underline">{name}</DetailLink>
              : <DetailLink to="/fund/$code" params={{code:row.id}} className="truncate hover:underline">{name}</DetailLink>}
            <data value={amount} title={num(amount,2)+' 元'} className="shrink-0 font-medium tabular-nums">{tradeYuan(amount)}</data>
          </header>
          <ValueBar label={name+'持仓金额（元）'} value={amount} max={max}/>
        </li>
      })}</ol>
      {rows.length>6 && <p className="text-xs text-muted-foreground">按市值展示前 6 项，共 {rows.length} 项</p>}
    </> : <DataPlaceholder title="暂无已披露的正持仓金额"/>}
  </section>
}

function disclosedFans(raw: string | null) {
  if (raw == null) return null
  const match = String(raw).trim().replace(/[,，]/g,'').match(/^(\d+(?:\.\d+)?)\s*(万|亿)?\s*(?:人)?$/)
  return match ? Number(match[1]) * (match[2] === '万' ? 10000 : match[2] === '亿' ? 100000000 : 1) : null
}

export function HolderAudienceChart({ data }: { data: HoldingSummary }) {
  const [selected,setSelected] = useState('')
  const points = data.holders.flatMap(h => {
    const fans = disclosedFans(h.fans)
    const amount = h.amount == null ? NaN : Number(h.amount)
    return fans == null || !Number.isFinite(amount) || amount<=0 ? [] : [{...h, fans, amount}]
  })
  if (points.length < 2) return null
  const current = points.find(p=>p.id===selected) ?? points[0]
  return <figure className="mt-5 space-y-2 border-t border-border pt-4">
    <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-semibold">粉丝数与本公司持仓</h3><small className="text-muted-foreground">两项均披露 · {points.length} 人</small>
    </figcaption>
    <AnalyticalChart label="粉丝数与本公司持仓" height={184} onInspect={setSelected} onSelect={setSelected}
      data={{kind:'scatter', xLabel:'粉丝（人）',yLabel:'持仓（元）',active:current.id,
        points:points.map(p=>({id:p.id,name:creatorDisplayName(p.name,p.id),x:p.fans,y:p.amount}))}}/>
    <footer className="flex flex-wrap items-center justify-between gap-2 text-xs">
      <select aria-label="查看散点达人" value={current.id} onChange={e=>setSelected(e.target.value)} className="max-w-40 rounded border border-border bg-background px-2 py-1">
        {points.map(p=><option key={p.id} value={p.id}>{creatorDisplayName(p.name,p.id)}</option>)}
      </select>
      <DetailLink to="/creators/$creatorId" params={{creatorId:current.id}} className="hover:underline">粉丝 {num(current.fans,0)} 人 · 持仓 {num(current.amount,2)} 元 ↗</DetailLink>
    </footer>
  </figure>
}
