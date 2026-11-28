import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { plazaPanel } from '@/components/layout/plaza'
import { useCompare, type CompareKind } from '@/lib/compare'

const areas = [
  { kind: 'fund', title: '基金对比' },
  { kind: 'company', title: '公司对比' },
  { kind: 'creator', title: '达人对比' },
] as const

export const workspaceClass = 'mx-auto flex w-full max-w-[100rem] flex-col gap-4 py-5 sm:py-6'
export const panelClass = plazaPanel + ' space-y-4 p-4 xl:p-5'
export const fieldClass = 'h-8 rounded-lg border border-border bg-background px-2.5 text-sm'

export function CompareHeader({ kind, children }: { kind: CompareKind; children?: ReactNode }) {
  const basket = useCompare()
  return <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
    <nav aria-label="对比板块" className="flex flex-wrap items-center gap-1.5">{areas.map(area => {
      const ids = basket.filter(item => item.kind === area.kind).map(item => item.id).join(',') || undefined
      const cls = 'inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors'
      const label = area.title
      if (area.kind === kind) return <h1 key={kind} aria-current="page" className={cls + ' border-primary/25 bg-primary/8 text-primary'}>{label}</h1>
      if (area.kind === 'fund') return <Link key={area.kind} to="/fund-compare" search={{ codes: ids }} className={cls + ' border-border bg-card text-foreground/72 hover:bg-muted hover:text-foreground'}>{label}</Link>
      return <Link key={area.kind} to={area.kind === 'company' ? '/company-compare' : '/creator-compare'} search={{ ids }} className={cls + ' border-border bg-card text-foreground/72 hover:bg-muted hover:text-foreground'}>{label}</Link>
    })}</nav>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </header>
}

export type MatrixRow = { label: string; cells: ReactNode[]; hint?: string; select?: () => void; selected?: boolean }
export function OperatingMatrix({ label, columns, rows, indicatorLabel = '经营指标' }: {
  label: string; columns: { key: string; title: ReactNode }[]; rows: MatrixRow[]; indicatorLabel?: string
}) {
  return <section aria-label={label} tabIndex={0} className="table-scroll overflow-x-auto rounded-xl border border-border/70">
    <table aria-label={label} className="w-full border-collapse text-sm">
      <thead><tr className="bg-accent/55"><th scope="col" className="sticky left-0 z-10 w-24 min-w-22 bg-card px-2.5 py-2.5 text-left font-medium sm:w-44 sm:min-w-32 sm:px-4 sm:py-3">{indicatorLabel}</th>
        {columns.map(col => <th key={col.key} scope="col" className="min-w-30 px-2.5 py-2.5 text-right font-semibold sm:min-w-40 sm:px-4 sm:py-3">{col.title}</th>)}</tr></thead>
      <tbody>{rows.map(row => <tr key={row.label} className="border-t border-border/65">
        <th scope="row" title={row.hint} className="sticky left-0 z-10 bg-card px-2.5 py-2.5 text-left font-medium sm:px-4 sm:py-3">{row.select ? <button className="text-left hover:text-primary aria-pressed:text-primary" type="button" aria-pressed={row.selected} onClick={row.select}>{row.label}</button> : row.label}</th>
        {row.cells.map((cell,i) => <td key={columns[i].key} className="figure px-2.5 py-2.5 text-right sm:px-4 sm:py-3">{cell}</td>)}</tr>)}</tbody>
    </table>
  </section>
}
