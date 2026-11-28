import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { Button } from '@/components/ui/button'
import { EMPTY, num } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import { sourceLink } from '@/lib/fund-research'
import type { Amount } from '@/lib/product-api'

export const surface = 'min-w-0 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5'
export const sourceAction =
  'inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline'

export function SourceLink({ url, fallback, children }: { url?: string | null; fallback?: string | null; children: ReactNode }) {
  const href = sourceLink(url, fallback)
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={sourceAction}>
      {children}
      <ArrowUpRight aria-hidden size={15} />
    </a>
  ) : (
    <>{children}</>
  )
}

export function measure(value: Amount | null | undefined, digits: number, unit = '') {
  const n = numeric(value)
  return n == null ? EMPTY : num(n, digits) + unit
}

export function ResearchPanel({
  title,
  meta,
  actions,
  children,
  id,
  plain = false,
}: {
  title: string
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
  id?: string
  plain?: boolean
}) {
  const uid = useId()
  return (
    <article id={id} aria-labelledby={uid} className={plain ? 'min-w-0' : surface}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
        <hgroup>
          <h2 id={uid} className="text-lg font-semibold leading-tight tracking-tight sm:text-xl">
            {title}
          </h2>
          {meta && <p className="mt-1 text-xs leading-relaxed text-(--ink-secondary)">{meta}</p>}
        </hgroup>
        {actions}
      </header>
      {children}
    </article>
  )
}

export function Facts({ entries, wide = false }: { entries: [string, ReactNode][]; wide?: boolean }) {
  return (
    <dl className={'grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 ' + (wide ? 'xl:grid-cols-3' : '')}>
      {entries.map(([label, value], index) => (
        <div key={label + '-' + index} className="min-w-0">
          <dt className="text-xs text-(--ink-secondary)">{label}</dt>
          <dd className="mt-1.5 break-words text-sm font-medium tabular-nums">{value === '' || value == null ? '未披露' : value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function DetailTable({
  title,
  columns,
  rows,
  pageSize,
  empty,
  align = [],
}: {
  title: string
  columns: string[]
  rows: { key: string; cells: ReactNode[] }[]
  pageSize?: number
  empty?: string
  align?: number[]
}) {
  const [requested, setPage] = useState(0)
  const count = rows.length
  const size = pageSize ?? (count || 1)
  const pages = Math.ceil(count / size)
  const page = Math.max(0, Math.min(requested, pages - 1))
  if (!count) return <DataPlaceholder size="compact" title={empty ?? '暂无' + title + '记录'} />
  return (
    <>
      <section role="region" tabIndex={0} aria-label={title + '明细'} className="min-w-0 overflow-x-auto rounded-md focus-visible:outline-ring">
        <table className="w-full border-collapse text-left text-sm tabular-nums">
          <caption className="sr-only">{title}</caption>
          <thead className="border-b border-border bg-surface-subtle text-xs text-(--ink-secondary)">
            <tr>
              {columns.map((col, i) => (
                <th key={col} scope="col" className={'whitespace-nowrap px-2 py-2 font-medium sm:px-3 ' + (align.includes(i) ? 'text-right' : '')}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * size, (page + 1) * size).map(row => (
              <tr key={row.key} className="border-b border-border/55 even:bg-foreground/2 last:border-0 hover:bg-primary/4">
                {row.cells.map((cell, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className="px-2 py-2.5 font-medium sm:px-3">
                      {cell ?? EMPTY}
                    </th>
                  ) : (
                    <td key={i} className={'px-2 py-2.5 sm:px-3 ' + (align.includes(i) ? 'whitespace-nowrap text-right' : '')}>
                      {cell ?? EMPTY}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <small className="text-(--ink-secondary)" aria-live="polite">
            {page * size + 1}–{Math.min(count, (page + 1) * size)} / {count} 条
          </small>
          <div className="flex items-center gap-1">
            <Button
              label={title + '上一页'}
              isIconOnly
              icon={<ChevronLeft size={16} />}
              variant="secondary"
              isDisabled={!page}
              onClick={() => setPage(page - 1)}
            />
            <label className="flex min-h-10 items-center px-1 text-xs">
              <select aria-label={title + '页码'} value={page} onChange={e => setPage(Number(e.target.value))} className="min-h-10 bg-transparent px-1">
                {Array.from({ length: pages }, (_, i) => (
                  <option key={i} value={i}>
                    第 {i + 1} 页
                  </option>
                ))}
              </select>
            </label>
            <Button
              label={title + '下一页'}
              isIconOnly
              icon={<ChevronRight size={16} />}
              variant="secondary"
              isDisabled={page + 1 >= pages}
              onClick={() => setPage(page + 1)}
            />
          </div>
        </div>
      )}
    </>
  )
}

export function PeriodPicker({
  items,
  value,
  onChange,
  label,
}: {
  items: { key: string; name: string }[]
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <fieldset aria-label={label} className="flex max-w-full flex-wrap gap-0.5 rounded-lg bg-muted p-1">
      {items.map(item => (
        <button
          type="button"
          key={item.key}
          aria-label={item.name}
          aria-pressed={value === item.key}
          onClick={() => onChange(item.key)}
          className="min-h-10 min-w-10 cursor-pointer rounded-md px-1.5 text-sm text-(--ink-secondary) transition-colors hover:text-primary aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:shadow-xs sm:min-h-9 sm:px-3"
        >
          {item.name.startsWith('近') ? (
            <>
              <span className="hidden sm:inline">近</span>
              {item.name.slice(1)}
            </>
          ) : (
            item.name
          )}
        </button>
      ))}
    </fieldset>
  )
}
