import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, BookOpenText, ChevronRight, ListFilter, WalletCards } from 'lucide-react'
import { Token } from '@/components/ui/badge'
import { PlatformIcon, platformLabel } from '@/components/platform-icon'
import { CreatorIdentity } from '@/components/creator-identity'
import { CreatorCardSurface } from '@/components/creator-card-surface'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { AddToCompare } from '@/components/compare-dock'
import { FavoriteButton } from '@/components/favorite-button'
import { CREATOR_OPERATION_COLORS, CREATOR_OPERATION_LABELS, creatorAttributeLabel, creatorDisplayName, creatorStylesLabel } from '@/lib/creator-labels'
import { EMPTY, num, tradeYuan } from '@/lib/format'
import type { ContentIndex } from './creator-discovery-data'
import type { CreatorPost, CreatorRow } from '@/lib/creator-api'

const sorts = { trades: '交易频次', fans: '粉丝数', net: '净买入', latest: '最新操作', interactions: '采集互动' }

export function CreatorSort({ value, onChange, candidate }: { value: string; onChange: (value: string) => void; candidate: boolean }) {
  return <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><ListFilter size={15} aria-hidden/>排序
    <select value={value} onChange={e => onChange(e.target.value)} className="rounded-md border border-border bg-card px-2 py-1 text-foreground">
      {candidate && <option value="">关联基金匹配度</option>}
      {Object.entries(sorts).flatMap(([key, label]) => ['desc', 'asc'].map(dir =>
        <option key={key + dir} value={key + ':' + dir}>{label} {dir === 'desc' ? '↓' : '↑'}</option>))}
    </select>
  </label>
}

type Trade = CreatorRow['ownTrades'][number]

function disclosedSum(trades: Trade[]) {
  if (!trades.length || trades.some(t => t.amount == null)) return EMPTY
  return tradeYuan(trades.reduce((sum, t) => sum + Number(t.amount), 0))
}

const tradeAmountColors = {
  buy: 'text-positive', sell: 'text-negative', plan: 'text-primary', convert: 'text-(--chart-2)',
} as const

function OwnTradeList({ trades }: { trades: Trade[] }) {
  const days = new Map<string, Trade[]>()
  for (const trade of trades) {
    const entries = days.get(trade.date)
    if (entries) entries.push(trade)
    else days.set(trade.date, [trade])
  }

  return <section aria-label="按日分组的本公司操作明细" tabIndex={0}
    className="mt-2 max-h-80 overflow-auto rounded-lg border border-border/75 focus-visible:outline-primary">
    <table aria-label="本公司操作明细" className="w-full min-w-xl table-fixed border-separate border-spacing-0 text-left text-sm">
      <colgroup><col className="w-1/6"/><col className="w-1/10"/><col/><col className="w-1/6"/><col className="w-1/5"/></colgroup>
      <thead className="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
        <tr>{['交易日', '操作', '基金名称', '金额（元）', '持仓证据日期'].map((title, i) =>
          <th key={title} scope="col" className={'border-b border-border px-3 py-2 font-medium ' + (i >= 3 ? 'text-right' : '')}>{title}</th>)}</tr>
      </thead>
      {[...days].sort(([a], [b]) => b.localeCompare(a)).map(([date, entries]) =>
        <tbody key={date} className="[&+tbody>tr:first-child>*]:border-t [&+tbody>tr:first-child>*]:border-border/75">{entries.map((trade, i) => {
          const type = trade.type as keyof typeof CREATOR_OPERATION_LABELS
          const hasAmount = trade.amount != null
          return <tr key={i}>
            {i === 0 && <th scope="rowgroup" rowSpan={entries.length} className="bg-muted/35 px-3 py-2.5 align-top font-medium">
              <time className="figure whitespace-nowrap" dateTime={date}>{date}</time>
              <small className="mt-0.5 block text-xs font-normal text-muted-foreground">{entries.length} 笔</small>
            </th>}
            <td className="px-3 py-2"><Token size="sm" label={CREATOR_OPERATION_LABELS[type] ?? trade.type} color={CREATOR_OPERATION_COLORS[type] ?? 'gray'}/></td>
            <td className="break-words px-3 py-2"><Link to="/fund/$code" params={{code:trade.code}} className="font-medium hover:text-primary hover:underline">{trade.name || trade.code}</Link></td>
            <td className={'figure whitespace-nowrap px-3 py-2 text-right font-semibold ' + (hasAmount ? tradeAmountColors[type] ?? '' : 'text-muted-foreground')}>
              {hasAmount ? num(Number(trade.amount)) : EMPTY}
            </td>
            <td className="figure whitespace-nowrap px-3 py-2 text-right text-xs text-muted-foreground">
              {trade.priorHoldingDate ? <time dateTime={trade.priorHoldingDate}>{trade.priorHoldingDate}</time> : EMPTY}
            </td>
          </tr>
        })}</tbody>)}
    </table>
  </section>
}

function Metric({ label, value, note, highlight }: { label: string; value: string; note?: string; highlight?: boolean }) {
  const [figure, unit] = value.split(' ')
  const isEmpty = figure === EMPTY
  return <section className="min-w-0 px-3 py-1">
    <dt className="text-xs text-foreground/72">{label}</dt>
    <dd className={'mt-1 whitespace-nowrap figure text-lg font-bold tracking-tight ' + (isEmpty ? 'text-ink-tertiary font-medium' : highlight ? 'text-foreground' : 'text-foreground')}>
      {figure}{unit && <small className="ml-1 text-xs font-normal text-ink-tertiary">{unit}</small>}</dd>
    {note && <dd className="mt-0.5 text-xs text-ink-tertiary">{note}</dd>}
  </section>
}

function CreatorCard({ row, post, postState, ownPost }: {
  row: CreatorRow; post?: CreatorPost; ownPost: boolean; postState: string
}) {
  const name = creatorDisplayName(row.name, row.id)
  const attr = creatorAttributeLabel(row.accountAttr)
  const styles = creatorStylesLabel(row.styleTags)
  const platforms = [...new Set(row.platforms.map(p => platformLabel(p.name)).filter(Boolean))]
  const ops = row.ownTrades
  const buys = ops.filter(t => t.type === 'buy' || t.type === 'plan')
  const additions = buys.filter(t => t.priorHoldingDate)
  const activeDays = new Set(ops.map(t => t.date)).size
  const holding = row.holdingFunds[0]
  const latest = row.latestOperation
  const fund = latest?.fundName || latest?.fundCode
  const target = latest?.targetFundName || latest?.targetFundCode
  const mix = Object.entries(CREATOR_OPERATION_LABELS)
    .map(([type, label]) => ({ label, count: ops.filter(t => t.type === type).length }))
    .filter(item => item.count > 0)
  const url = post?.targetUrl
  return <CreatorCardSurface>
    <section className="grid items-center gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(12rem,1.1fr)_minmax(0,2.6fr)_auto]">
      <section className="min-w-0 space-y-2.5">
        <div className="flex items-center gap-3">
          <CreatorIdentity id={row.id} name={name} avatar={row.avatarUrl} subtitle={platforms.length > 0 && <div className="flex flex-wrap gap-1.5">{platforms.map(platform =>
            <span key={platform} role="img" title={platform} aria-label={platform}><PlatformIcon name={platform}/></span>)}</div>}/>
          <FavoriteButton kind="creator" id={row.id} name={name} className="ml-auto"/>
        </div>
        {(attr || styles !== EMPTY) && <div className="flex flex-wrap gap-1.5">
          {attr && <span className="rounded border border-border bg-muted px-2 py-0.5 text-xs text-foreground/72">{attr}</span>}
          {styles !== EMPTY && styles.split('、').map(style => <span key={style} className="rounded border border-border bg-muted px-2 py-0.5 text-xs text-foreground/72">{style}</span>)}
          {row.ownHolding != null && <span className="rounded border border-primary/25 bg-primary/8 px-2 py-0.5 text-xs font-medium text-primary">本司持仓</span>}
        </div>}
      </section>
      <dl className="grid grid-cols-2 gap-y-2 rounded-md border border-border bg-muted px-1 py-3 sm:grid-cols-4 sm:divide-x sm:divide-border">
        <Metric label="粉丝数" value={num(row.fans == null ? null : Number(row.fans), 0)}/>
        <Metric label="近30天交易" value={num(row.trades, 0) + ' 笔'} note="采集范围内"/>
        <Metric label="本公司持仓" value={tradeYuan(row.ownHolding == null ? null : Number(row.ownHolding))} highlight={row.ownHolding != null}/>
        <Metric label="本公司确认买入" value={disclosedSum(buys)} note={ops.length ? '近30天 · 操作 ' + activeDays + ' 天' : '近30天'}/>
      </dl>
      <section className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
        <DetailLink to="/creators/$creatorId" params={{creatorId:row.id}} className="inline-flex min-h-8 items-center justify-center gap-1 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary">查看详情<ArrowUpRight size={13} aria-hidden/></DetailLink>
        <AddToCompare kind="creator" id={row.id} name={name} sub={attr}/>
      </section>
    </section>
    <section className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-border px-4 py-2.5 text-xs text-foreground/72 sm:px-5">
      {latest && fund && <p className="flex min-w-0 flex-wrap items-baseline gap-2"><time className="tabular-nums text-ink-tertiary">{latest.date?.slice(5)}</time>
        最近实盘<Token label={(CREATOR_OPERATION_LABELS[latest.type as keyof typeof CREATOR_OPERATION_LABELS] || '操作') + (latest.pending ? '确认中' : '')}
          size="sm" color={CREATOR_OPERATION_COLORS[latest.type as keyof typeof CREATOR_OPERATION_COLORS] ?? 'gray'}/>
        <Link className="font-medium text-foreground hover:text-primary" to="/creators/$creatorId" params={{creatorId:row.id}} search={{kind:'ops',span:30}}>{fund}{target && ' → ' + target}</Link></p>}
      {holding && <p className="flex min-w-0 items-baseline gap-2"><WalletCards size={13} className="self-center text-ink-tertiary" aria-hidden/>观察持仓
        <Link to="/fund/$code" params={{code:holding.code}} className="font-medium text-foreground hover:text-primary">{holding.name || holding.code}</Link>
        {row.holdingFunds.length > 1 && <DetailLink to="/creators/$creatorId" params={{creatorId:row.id}} search={{kind:'hold'}} className="text-ink-tertiary hover:text-primary hover:underline">共 {row.holdingFunds.length} 只 ›</DetailLink>}</p>}
      <p className="flex min-w-0 items-baseline gap-2"><BookOpenText size={13} className="shrink-0 self-center text-ink-tertiary" aria-hidden/>
        {post ? <>{ownPost ? '本公司相关发文' : '达人近期发文'} {url && /^(https?:\/\/|alipays:\/\/)/i.test(url) ? <a href={url} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:text-primary">{post.title || post.summary || '查看原帖'} ↗</a> : post.title || post.summary || '未披露标题'}<time className="tabular text-ink-tertiary">{post.publishedAt?.slice(0,10)}</time></> :
          <small className="text-xs text-ink-tertiary">{postState === 'error' ? '相关原帖加载失败' : postState === 'pending' ? '正在加载原帖…' : '当前样本暂无本公司相关原帖'}</small>}
      </p>
    </section>
    {!!ops.length && <details className="group border-t border-border px-4 py-2.5 text-xs sm:px-5">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-foreground/72 hover:text-primary"><ChevronRight aria-hidden size={14} className="transition-transform group-open:rotate-90"/><strong className="font-medium text-foreground">本公司操作明细</strong>
        <small className="text-xs text-ink-tertiary">{mix.map(m => m.label + ' ' + m.count + ' 笔').join(' / ')}{additions.length > 0 && ' · 有持仓证据的加仓 ' + disclosedSum(additions)}</small></summary>
      <OwnTradeList trades={ops}/>
    </details>}
  </CreatorCardSurface>
}

export function CreatorCards({ rows, content, postState }: {
  rows: CreatorRow[]; content: ContentIndex; postState: string
}) {
  const [limit, setLimit] = useState(24)
  return <section aria-label="达人运营卡片">
    <ul className="space-y-3">{rows.slice(0, limit).map(row => {
      const activity = content.get(row.id)
      return <li key={row.id}><CreatorCard row={row} post={activity?.latestOwn ?? activity?.latest} ownPost={Boolean(activity?.latestOwn)} postState={postState}/></li>
    })}</ul>
    {limit < rows.length && <button type="button" className="my-3 w-full rounded-lg border border-border py-2 text-sm" onClick={() => setLimit(limit + 24)}>查看更多达人</button>}
  </section>
}
