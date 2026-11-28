import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface FilterMatrixChipOption {
  value: string
  label: string
  icon?: ReactNode
}

export interface FilterMatrixChipRow {
  kind: 'chips'
  key: string
  label: string
  allLabel?: string
  options: readonly FilterMatrixChipOption[]
  selected: readonly string[]
  onChange: (next: string[]) => void
  trailing?: ReactNode
}

export interface FilterMatrixCheckOption {
  key: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export interface FilterMatrixControlsRow {
  kind: 'controls'
  key: string
  label: string
  checkboxes?: readonly FilterMatrixCheckOption[]
  controls?: readonly { key: string; node: ReactNode }[]
  trailing?: ReactNode
}

export type FilterMatrixRow = FilterMatrixChipRow | FilterMatrixControlsRow

/** 胶囊行：所有维度固定横向排列（标签在左、选项在右），默认多选。 */
function ChipRow({ row }: { row: FilterMatrixChipRow }) {
  const selectedSet = new Set(row.selected)
  const isAll = row.selected.length === 0

  function toggle(value: string) {
    const next = new Set(selectedSet)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    row.onChange([...next])
  }

  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="w-20 shrink-0 text-xs font-medium text-ink-tertiary">{row.label}</span>
      <div
        role="group"
        aria-label={row.label}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
      >
        <button
          type="button"
          aria-pressed={isAll}
          onClick={() => row.onChange([])}
          className={cn(
            'relative inline-flex h-7 shrink-0 cursor-pointer items-center rounded-md px-2.5 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring',
            isAll ? 'font-semibold text-primary' : 'text-foreground/80 hover:bg-muted hover:text-foreground',
          )}
        >
          {isAll && <span aria-hidden className="absolute inset-0 rounded-md bg-primary/10" />}
          <span className="relative z-10">{row.allLabel ?? '全部'}</span>
        </button>

        {row.options.map(opt => {
          const active = selectedSet.has(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(opt.value)}
              className={cn(
                'relative inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring',
                active ? 'font-semibold text-primary' : 'text-foreground/80 hover:bg-muted hover:text-foreground',
              )}
            >
              {active && <span aria-hidden className="absolute inset-0 rounded-md bg-primary/10" />}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {opt.icon}
                <span>{opt.label}</span>
              </span>
            </button>
          )
        })}

        {row.trailing}
      </div>
    </div>
  )
}

function ControlsRow({ row }: { row: FilterMatrixControlsRow }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="w-20 shrink-0 text-xs font-medium text-ink-tertiary">{row.label}</span>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {row.checkboxes?.map(cb => (
          <label
            key={cb.key}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-xs text-foreground transition-colors hover:bg-muted select-none"
          >
            <span
              className={cn(
                'flex size-3.5 shrink-0 items-center justify-center rounded border transition-colors',
                cb.checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
              )}
            >
              <input
                type="checkbox"
                checked={cb.checked}
                onChange={e => cb.onChange(e.currentTarget.checked)}
                className="sr-only"
              />
              {cb.checked && <Check size={10} strokeWidth={2.75} aria-hidden />}
            </span>
            <span className={cn(cb.checked && 'font-medium text-primary')}>{cb.label}</span>
          </label>
        ))}
        {row.controls?.map(ctrl => (
          <div key={ctrl.key} className="inline-flex items-center">
            {ctrl.node}
          </div>
        ))}
        {row.trailing && <div className="ml-auto flex flex-wrap items-center gap-2">{row.trailing}</div>}
      </div>
    </div>
  )
}

export function CatalogFilterMatrix({
  rows,
  footer,
  ariaLabel = '筛选条件矩阵',
  className,
}: {
  rows: readonly FilterMatrixRow[]
  footer?: ReactNode
  ariaLabel?: string
  className?: string
}) {
  return (
    <Card padding={0} aria-label={ariaLabel} className={cn('px-4 py-1.5 sm:px-5', className)}>
      <div className="divide-y divide-border/70">
        {rows.map(row =>
          row.kind === 'chips' ? <ChipRow key={row.key} row={row} /> : <ControlsRow key={row.key} row={row} />,
        )}
      </div>
      {footer && <div className="border-t border-border/70 py-2.5">{footer}</div>}
    </Card>
  )
}
