import { useMemo, useState } from 'react'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { ChevronRight } from 'lucide-react'
import { DataPlaceholder } from '@/components/data-state'
import { overlaySize } from '@/components/layout/overlay-size'
import type { CreatorRow, HoldingFund } from '@/lib/creator-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { num } from '@/lib/format'
import { HoldingCollection } from './creator-holding-collection'
import './creator-holding-folders.css'

type Group = { company: string; funds: HoldingFund[]; amount: number }

export function CreatorHoldingFolders({ creator }: { creator: CreatorRow }) {
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState<string>()
  const groups = useMemo(() => {
    const byCompany = new Map<string, Group>()
    for (const fund of creator.holdingFunds) {
      const company = fund.company || '公司待核实'
      const group = byCompany.get(company) ?? { company, amount: 0, funds: [] }
      group.funds.push(fund)
      group.amount += Number(fund.amount ?? 0)
      byCompany.set(company, group)
    }
    return [...byCompany.values()].sort((a, b) => b.amount - a.amount || a.company.localeCompare(b.company, 'zh-CN'))
  }, [creator.holdingFunds])
  const active = groups.find(group => group.company === selected)
  return <section className="mt-4 border-t border-border/65 pt-2.5" aria-label="持仓基金公司">
    <header className="flex items-center justify-between"><h3 className="text-xs font-semibold text-(--plaza-subtle)">持仓基金公司</h3>
      {groups.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="text-xs text-primary">
        {expanded ? '收起' : `查看全部 ${groups.length} 家`}
      </button>}
    </header>
    {groups.length ? <ul className="divide-y divide-border">
      {(expanded ? groups : groups.slice(0, 3)).map(group => <li key={group.company}>
        <button type="button" aria-haspopup="dialog" onClick={() => setSelected(group.company)}
          className="flex min-h-9 w-full items-center gap-2 rounded-sm text-left text-sm hover:bg-muted focus-visible:outline-ring">
          <span className="min-w-0 flex-1 truncate">{group.company}</span>
          <span className="figure shrink-0 text-xs text-foreground/72">{group.funds.length} 只基金</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </li>)}
    </ul>
      : <section className="grid min-h-24 place-items-center"><DataPlaceholder size="compact" title="暂无披露持仓"/></section>}
    {active && <Dialog aria-label="基金公司持仓明细" isOpen onOpenChange={open => { if (!open) setSelected(undefined) }} width={overlaySize.dialog.standard} padding={0}>
      <DialogHeader className="px-5! py-4!" title={creatorDisplayName(creator.name, creator.id) + ' · 持仓基金'} subtitle={creator.holdingDate ? creator.holdingDate + ' 披露' : undefined} hasDivider onOpenChange={() => setSelected(undefined)}/>
      <section className="max-h-[70dvh] space-y-5 overflow-y-auto p-4 sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/5 p-3.5">
          <label className="grid gap-1 text-xs text-muted-foreground">基金公司<select className="max-w-full rounded-md border border-border bg-card px-2 py-1.5 text-sm font-semibold text-foreground" value={active.company} onChange={e => setSelected(e.target.value)}>
            {groups.map(group => <option key={group.company}>{group.company}</option>)}</select></label>
          <span className="text-right text-xs text-muted-foreground">{active.funds.length} 只基金 · 持仓合计
            <strong className="figure mt-1 block text-lg font-semibold text-foreground">{active.funds.every(f => f.amount != null) ? '¥' + num(active.amount, 2) : '未披露'}</strong></span>
        </header>
        <HoldingCollection key={active.company} company={active.company} funds={active.funds}/>
      </section>
    </Dialog>}
  </section>
}
