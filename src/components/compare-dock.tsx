import { creatorDisplayName } from '@/lib/creator-labels'
import { useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { Check, Layers, Plus, X } from 'lucide-react'
import { COMPARE_MAX, KIND_LABEL, compare, useCompare, type CompareItem, type CompareKind } from '@/lib/compare'
import { cn } from '@/lib/utils'

/** 对比篮只管理选择，三类对象各自在经营对比页展开。 */
export function CompareDock({inline = false}: {inline?: boolean}) {
  const items = useCompare()
  const location = useRouterState({select:state=>state.location})
  const pathname = location.pathname.replace(/\/$/, '')
  const [expanded,setExpanded] = useState(false)
  const [kind,setKind] = useState<CompareKind>('fund')
  if (!items.length || ['/fund-compare','/company-compare','/creator-compare'].includes(pathname) ||
      ['/peers','/creators'].includes(pathname) !== inline) return null
  const kinds = [...new Set(items.map(i=>i.kind))]
  const active = kinds.includes(kind) ? kind : kinds[0]
  const shown = items.filter(i=>i.kind===active)
  const ids = shown.map(i=>i.id).join(',')
  const search = location.search
  const platform = typeof search.platform === 'string' ? search.platform : undefined
  const target = search.holdingFund ?? search.candidateFund ?? search.product
  const fund = typeof target==='string' ? target : undefined
  const model = {className:'inline-flex items-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:brightness-110',onClick:()=>setExpanded(false)}
  const start = active==='fund' ? <Link {...model} to="/fund-compare" search={{codes:ids,platform}}>开始基金对比</Link>
    : active==='company' ? <Link {...model} to="/company-compare" search={{ids,platform:platform?.split(',')[0]}}>开始公司对比</Link>
    : <Link {...model} to="/creator-compare" search={{ids,platform:platform?.split(',')[0],fund}}>开始达人对比</Link>
  return <aside aria-label="对比篮" className={cn('z-40 flex flex-col items-end gap-2 print:hidden',inline?'relative shrink-0':'fixed right-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:right-6')}>
    {expanded && <section className={cn('w-[min(20rem,calc(100vw-2rem))] space-y-3 rounded-2xl border border-border bg-card p-4 shadow-lg',inline && 'absolute right-0 bottom-full mb-2')}>
      <header className="flex items-center justify-between"><h2 className="card-title-art">对比篮</h2>
        <button type="button" onClick={()=>compare.clear()} className="text-xs text-muted-foreground">清空选择</button></header>
      {kinds.length>1 && <nav aria-label="已选类型" className="flex gap-1">{kinds.map(k=><button type="button" key={k} aria-pressed={k===active}
        onClick={()=>setKind(k)} className="rounded-lg px-2 py-1 text-xs aria-pressed:bg-primary/10 aria-pressed:text-primary">{KIND_LABEL[k]}</button>)}</nav>}
      <ul className="divide-y divide-border">{shown.map(item=><li key={item.id} className="flex items-center justify-between gap-2 py-2"><DetailLinkFor item={item}/>
        <button type="button" aria-label={'移除'+item.name} onClick={()=>compare.remove(active,item.id)}><X size={15}/></button></li>)}</ul>
      {start}
    </section>}
    <section className="flex items-center gap-2 rounded-xl border border-border bg-card p-1.5 shadow-sm">
      <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)} className="inline-flex items-center gap-2 px-2 text-sm">
        <Layers size={16} className="text-primary"/>对比篮 · {items.length}</button>
      {inline && start}
    </section>
  </aside>
}

/** 对比表头里的实体链接：三类实体各自唯一详情页 */
function DetailLinkFor({ item }: { item: CompareItem }) {
  const className = 'block truncate text-sm font-medium transition-colors hover:text-primary'
  if (item.kind === 'fund') {
    return (
      <Link to="/fund/$code" params={{ code: item.id }} className={className}>
        {item.name}
      </Link>
    )
  }
  if (item.kind === 'company') {
    return (
      <Link to="/company/$owner" params={{ owner: item.id }} className={className}>
        {item.name}
      </Link>
    )
  }
  return (
    <Link to="/creators/$creatorId" params={{ creatorId: item.id }} className={className}>
      {creatorDisplayName(item.name, item.id)}
    </Link>
  )
}

/**
 * 「加入对比」按钮：详情页头部统一放这一个。
 * 已加入时是可逆的（再点即移除），不弹确认——这个动作的代价是零。
 */
export function AddToCompare({ kind, id, name, sub }: CompareItem) {
  const items = useCompare()
  const added = items.some(item => item.kind === kind && item.id === id)
  const full = !added && items.length >= COMPARE_MAX

  return (
    <button
      type="button"
      aria-pressed={added}
      title={full ? `对比篮已满（${COMPARE_MAX} 项），先移除一项再加` : added ? '再点一次移出对比篮' : '加入对比篮，可在任意页面打开对比'}
      onClick={() => {
        if (full) return
        compare.toggle({ kind, id, name, sub })
      }}
      className={cn(
        'flex h-7 items-center gap-1.5 rounded-sm border px-2 text-xs transition-colors',
        added
          ? 'border-primary/40 bg-primary/5 text-primary hover:bg-primary/10'
          : 'border-border bg-card text-muted-foreground hover:text-foreground',
        full && 'cursor-not-allowed opacity-55',
      )}
      disabled={full}
    >
      {added ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
      {added ? '已加入对比' : '加入对比'}
    </button>
  )
}
