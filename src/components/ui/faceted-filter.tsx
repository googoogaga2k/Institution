import { Check, PlusCircle, X } from 'lucide-react'
import * as React from 'react'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export interface FacetedFilterOption {
  value: string
  label: string
  count?: number
}

export function FacetedFilter({
  title,
  options,
  selected,
  onChange,
  className,
}: {
  title: string
  options: FacetedFilterOption[]
  selected: string[]
  onChange: (next: string[]) => void
  className?: string
}) {
  const [query, setQuery] = React.useState('')
  const selectedSet = React.useMemo(() => new Set(selected), [selected])
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(opt => opt.label.toLowerCase().includes(q))
  }, [options, query])

  const toggle = (value: string) => {
    const next = new Set(selectedSet)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    onChange([...next])
  }

  return (
    <Popover>
      <PopoverTrigger>
        <button
          type="button"
          className={cn(
            'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
            selected.length > 0
              ? 'border-primary/40 bg-primary/5 text-primary'
              : 'border-border bg-card text-ink-secondary hover:bg-surface-hover hover:text-foreground',
            className,
          )}
        >
          <PlusCircle size={13} aria-hidden />
          <span>{title}</span>
          {selected.length > 0 && (
            <>
              <span className="mx-0.5 h-3.5 w-px bg-border" aria-hidden />
              <Badge size="sm" variant="default" className="px-1.5">
                {selected.length}
              </Badge>
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-1.5">
        {options.length > 6 && (
          <input
            type="text"
            placeholder={`筛选${title}`}
            value={query}
            onChange={e => setQuery(e.currentTarget.value)}
            className="mb-1.5 h-8 w-full rounded-lg border border-border bg-muted/40 px-2.5 text-xs text-foreground outline-none placeholder:text-ink-tertiary focus:border-ring"
          />
        )}
        <div className="max-h-56 overflow-y-auto overscroll-contain space-y-0.5">
          {filtered.map(opt => {
            const active = selectedSet.has(opt.value)
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggle(opt.value)}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-surface-hover',
                  active && 'font-medium text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded border transition-colors',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-card',
                  )}
                >
                  {active && <Check size={11} strokeWidth={2.5} />}
                </span>
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                {opt.count !== undefined && (
                  <span className="tabular text-[11px] text-ink-tertiary">{opt.count}</span>
                )}
              </button>
            )
          })}
          {filtered.length === 0 && (
            <p className="py-4 text-center text-xs text-ink-tertiary">无匹配选项</p>
          )}
        </div>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="mt-1.5 flex w-full cursor-pointer items-center justify-center gap-1 border-t border-border pt-1.5 text-xs text-ink-secondary hover:text-foreground"
          >
            <X size={12} /> 清除已选
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
