import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, GalleryVerticalEnd, LayoutGrid, List } from 'lucide-react'
import { FundCompanyMark } from '@/components/fund-company-identity'
import { EMPTY, num, pct, signed, tone } from '@/lib/format'
import type { HoldingFund } from '@/lib/creator-api'
import { numeric } from '@/lib/fund-operations'

const layouts = [
  { value: 'list', label: '列表', icon: List },
  { value: 'card', label: '卡片', icon: LayoutGrid },
  { value: 'pack', label: '堆叠', icon: GalleryVerticalEnd },
] as const
type View = (typeof layouts)[number]['value']

function HoldingValue({ label, value, kind }: { label: string; value: HoldingFund['amount']; kind: 'amount' | 'profit' | 'rate' }) {
  const n = numeric(value)
  const display = n == null ? EMPTY : kind === 'rate' ? pct(n) : kind === 'profit' ? signed(n) : num(n)
  return <section className="collection-value"><dt>{label}</dt>
    <dd className={'figure ' + (kind === 'amount' ? 'font-semibold' : tone(n))}>{display}</dd>
  </section>
}

// LeiBox Collection Layout Morph：同一组基金节点在行、网格和扇叠之间连续移动。
export function HoldingCollection({ company, funds }: { company: string; funds: HoldingFund[] }) {
  const [view, setView] = useState<View>('list')
  const [current, setCurrent] = useState(0)
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const uid = useId()
  const reduced = useReducedMotion()
  const transition = { duration: reduced ? 0 : 0.55, ease: [0.22, 0.68, 0, 1] as const }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    const offset: Record<string, number> = { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }
    const next = offset[event.key]
    if (next == null) return
    event.preventDefault()
    setView(layouts[next].value)
    tabs.current[next]?.focus()
  }
  return <LayoutGroup id={uid}>
    <section aria-label="持仓集合" className="holding-collection" data-view={view}>
      <header className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <span className="text-sm font-semibold">持仓明细<span className="ml-2 text-xs font-normal text-muted-foreground">金额单位：元</span></span>
        <nav role="tablist" aria-label="持仓展示方式" className="inline-flex rounded-full bg-muted/60 p-1">
          {layouts.map(({value, label, icon: Icon}, i) => <button key={value} type="button" role="tab" id={uid + value} ref={el => { tabs.current[i] = el }}
            aria-selected={value === view} aria-controls={uid + 'panel'} tabIndex={view === value ? 0 : -1}
            onKeyDown={e => navigate(e, i)} onClick={() => setView(value)}
            className="relative isolate inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground aria-selected:font-semibold aria-selected:text-foreground">
            {value === view && <motion.span aria-hidden layoutId="active-pill" transition={{...transition,duration: reduced ? 0 : 0.32}} className="absolute inset-0 -z-10 rounded-full bg-card shadow-xs"/>}
            <Icon size={14}/>{label}</button>)}
        </nav>
      </header>
      <section id={uid + 'panel'} role="tabpanel" aria-labelledby={uid + view} tabIndex={0}>
        {view === 'list' && <header className="collection-head" aria-hidden><span>基金名称 / 代码</span><span>金额 / 昨日收益</span><span>持有收益 / 收益率</span></header>}
        <ul className="collection-items">
          {funds.map((fund, i) => {
            const depth = (i - current + funds.length) % funds.length
            const packed = view === 'pack'
            const covered = packed && depth !== 0
            return <motion.li layout={!reduced} key={fund.code} transition={transition} initial={false}
              animate={{ rotate: packed ? [0,-7,7][Math.min(depth,2)] : 0, x: packed ? [0,-13,13][Math.min(depth,2)] : 0,
                y: packed ? -7 * Math.min(depth,2) : 0, scale: covered ? 0.94 : 1, opacity: packed && depth > 2 ? 0 : 1 }}
              style={{ zIndex: packed ? funds.length - depth : undefined }} aria-hidden={covered || undefined} className="collection-item">
              <header className="collection-fund"><span className="collection-mark"><FundCompanyMark name={company}/></span>
                <span className="min-w-0"><strong className="block break-words font-semibold">{fund.name || fund.code}</strong>
                  <small className="figure block text-xs text-muted-foreground">{fund.code}</small></span></header>
              <dl className="collection-numbers"><HoldingValue label="持仓金额" value={fund.amount} kind="amount"/>
                <HoldingValue label="昨日收益" value={fund.dayProfit} kind="profit"/></dl>
              <dl className="collection-numbers"><HoldingValue label="持有收益" value={fund.holdProfit} kind="profit"/>
                <HoldingValue label="持有收益率" value={fund.holdRate} kind="rate"/></dl>
            </motion.li>
          })}
        </ul>
        {view === 'pack' && funds.length > 1 && <nav className="mt-3 flex items-center justify-center gap-4" aria-label="翻阅持仓">
          <button type="button" className="collection-step" onClick={() => setCurrent((current + funds.length - 1) % funds.length)} aria-label="上一只基金"><ChevronLeft size={15}/></button>
          <span className="figure text-xs" aria-live="polite">{current + 1} / {funds.length}</span>
          <button type="button" className="collection-step" onClick={() => setCurrent((current + 1) % funds.length)} aria-label="下一只基金"><ChevronRight size={15}/></button>
        </nav>}
      </section>
    </section>
  </LayoutGroup>
}
