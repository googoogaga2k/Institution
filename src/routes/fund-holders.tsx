import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from '@/components/ui/avatar'
import { TextInput } from '@/components/ui/input'
import { Selector } from '@/components/ui/select'
import { DataPlaceholder } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { CreatorCardSurface } from '@/components/creator-card-surface'
import { CreatorIdentity } from '@/components/creator-identity'
import { platformLabel } from '@/components/platform-icon'
import type { FundHolder } from '@/lib/creator-api'
import { creatorAttributeLabel, creatorDisplayName, creatorStylesLabel } from '@/lib/creator-labels'
import { EMPTY, num } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import { useScrollEnd } from '@/lib/hooks/use-scroll-end'
import type { ProductDetail } from '@/lib/product-api'
import { FundHolderOperations } from './fund-recent-operations'

const batchSize = 10
const rowUnit = 4

export function HolderAvatars({ rows, fundName, code }: { rows: FundHolder[]; fundName: string; code: string }) {
  if (!rows.length) return null
  return <DetailLink to="/fund/$code" params={{ code }} aria-label={fundName + '的 ' + rows.length + ' 位持仓达人'}
    title={'查看 ' + rows.length + ' 位持仓达人'} className="inline-flex shrink-0 items-center -space-x-2 rounded-full px-0.5 py-1 hover:bg-primary/8">
    {rows.slice(0, 3).map(row => <Avatar key={row.id} size="sm" name={creatorDisplayName(row.name, row.id)}
      alt="" src={row.avatarUrl || undefined} className="ring-2 ring-card"/>)}
    {rows.length > 3 && <span className="relative grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-primary ring-2 ring-card">+{rows.length - 3}</span>}
  </DetailLink>
}

function stylesFor(row: FundHolder): string[] {
  return [...new Set([
    creatorAttributeLabel(row.accountAttr),
    ...creatorStylesLabel(row.styleTags).split('、'),
  ].filter((style): style is string => !!style && style !== EMPTY))]
}

export function FundHolderList({ rows, code, activity, bounded = false }: {
  rows: FundHolder[]
  code: string
  activity?: ProductDetail['creatorActivity']
  bounded?: boolean
}) {
  const [platform, setPlatform] = useState('')
  const [keyword, setKeyword] = useState('')
  const [style, setStyle] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [limit, setLimit] = useState(batchSize)
  const masonry = useRef<HTMLUListElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const holders = useMemo(() => rows.map(row => ({
    row, platform: row.platform ? platformLabel(row.platform) : '', styles: stylesFor(row), value: numeric(row.amount),
  })).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity)), [rows])
  const platforms = [...new Set(holders.map(holder => holder.platform).filter(Boolean))]
  const styles = [...new Set(holders.flatMap(holder => holder.styles))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  const search = keyword.trim().toLowerCase()
  const min = numeric(minAmount)
  const max = numeric(maxAmount)
  const invalidRange = min != null && max != null && min > max
  const filtered = invalidRange ? [] : holders.filter(holder =>
    (!platform || platform === holder.platform) &&
    (!style || holder.styles.includes(style)) &&
    (!search || creatorDisplayName(holder.row.name, holder.row.id).toLowerCase().includes(search)) &&
    (min == null || (holder.value != null && holder.value >= min)) &&
    (max == null || (holder.value != null && holder.value <= max)))
  const count = Math.min(limit, filtered.length)
  const load = useCallback(() => setLimit(count + batchSize), [count])
  const end = useScrollEnd(count < filtered.length, load, bounded ? scroll : undefined)
  const resetList = () => {
    setLimit(batchSize)
    if (bounded) scroll.current?.scrollTo(0, 0)
  }

  useLayoutEffect(() => {
    const cards = [...(masonry.current?.children ?? [])].filter((node): node is HTMLElement => node instanceof HTMLElement)
    if (!cards.length) return
    const resize = (card: HTMLElement) => {
      const span = Math.ceil(card.getBoundingClientRect().height / rowUnit)
      if (span > 0) card.style.gridRowEnd = 'span ' + span
    }
    const observer = new ResizeObserver(entries => entries.forEach(entry => {
      if (entry.target instanceof HTMLElement) resize(entry.target)
    }))
    for (const card of cards) {
      resize(card)
      observer.observe(card)
    }
    return () => observer.disconnect()
  }, [holders, search, platform, style, min, max, count])

  return <section aria-label="持仓达人列表" className="@container/holders flex min-h-0 min-w-0 flex-col gap-3">
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="panel-title-art">持仓达人</h2>
      <span className="text-xs text-ink-secondary" aria-live="polite">{filtered.length} 位 · 按持仓金额排序</span>
    </header>
    {holders.length > 0 && <div className="shrink-0 overflow-x-auto p-0.5">
      <div role="group" aria-label="持仓达人筛选" className="grid min-w-[31rem] grid-cols-[1fr_1.2fr_1fr_1.65fr] items-center gap-2">
        <Selector label="持仓平台" isLabelHidden size="sm" value={platform}
          options={[{ value: '', label: '全部平台' }, ...platforms.map(value => ({ value, label: value }))]}
          onChange={value => { setPlatform(value); resetList() }}/>
        <TextInput type="search" label="达人关键词" isLabelHidden placeholder="搜索达人" size="sm" value={keyword} hasClear
          onChange={value => { setKeyword(value); resetList() }}/>
        <Selector label="投资风格" isLabelHidden size="sm" value={style}
          options={[{ value: '', label: '全部风格' }, ...styles.map(value => ({ value, label: value }))]}
          onChange={value => { setStyle(value); resetList() }}/>
        <fieldset aria-label="持仓金额范围（元）" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
          <TextInput type="number" label="最低持仓金额（元）" isLabelHidden placeholder="最低（元）" size="sm" min={0} step="0.01"
            value={minAmount} onChange={value => { setMinAmount(value); resetList() }}/>
          <small className="text-ink-secondary" aria-hidden>至</small>
          <TextInput type="number" label="最高持仓金额（元）" isLabelHidden placeholder="最高（元）" size="sm" min={0} step="0.01"
            value={maxAmount} onChange={value => { setMaxAmount(value); resetList() }}/>
        </fieldset>
      </div>
    </div>}
    <div ref={scroll} role={bounded ? 'region' : undefined} aria-label={bounded ? '持仓达人卡片' : undefined}
      tabIndex={bounded ? 0 : undefined} className={bounded ? 'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-2 focus-visible:outline-ring' : 'min-w-0'}>
      {!count ? <DataPlaceholder size="compact" title={invalidRange ? '最低金额须小于或等于最高金额' :
        rows.length ? '没有符合筛选条件的达人' : '最近披露的持仓中没有达人持有该份额'}/>
        : <ul ref={masonry} className="grid auto-rows-[4px] grid-cols-1 items-start gap-x-3 @xl/holders:grid-cols-2 @4xl/holders:grid-cols-3">
          {filtered.slice(0, count).map(({ row, platform, value }) => (
            <li key={row.id} className="min-w-0 pb-3">
              <CreatorCardSurface>
                <div className="grid gap-3 p-3.5">
                  <CreatorIdentity id={row.id} name={row.name} avatar={row.avatarUrl} fund={code} platform={platform}/>
                  <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-2 gap-y-1.5 border-t border-border/65 pt-2.5">
                    <dl className="min-w-0">
                      <dt className="text-xs text-ink-secondary">本基金持仓</dt>
                      <dd className="figure mt-0.5 font-semibold">{value == null ? EMPTY : '¥' + num(value)}</dd>
                    </dl>
                    <FundHolderOperations code={code} creatorId={row.id} name={creatorDisplayName(row.name, row.id)} activity={activity}/>
                  </div>
                </div>
              </CreatorCardSurface>
            </li>
          ))}
        </ul>}
      <div ref={end} className="h-px" aria-hidden/>
    </div>
  </section>
}
