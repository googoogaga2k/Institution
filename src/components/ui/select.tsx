import { Check, ChevronDown, Search, X } from 'lucide-react'
import * as React from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export interface SelectorOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

export interface SelectorProps {
  label?: string
  isLabelHidden?: boolean
  options: SelectorOption[]
  value?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptySearchText?: string
  hasSearch?: boolean
  hasClear?: boolean
  size?: 'sm' | 'md'
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'input'
  width?: number | string
  disabled?: boolean
  renderValue?: (option: SelectorOption | undefined) => React.ReactNode
  controlClassName?: string
  className?: string
}

export function Selector({
  label,
  isLabelHidden = false,
  options,
  value,
  onChange,
  placeholder = '请选择',
  searchPlaceholder = '搜索选项',
  emptySearchText = '没有匹配项',
  hasSearch = false,
  hasClear = false,
  size = 'md',
  variant = 'secondary',
  width,
  disabled = false,
  renderValue,
  controlClassName,
  className,
}: SelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const composing = React.useRef(false)
  const id = React.useId()

  const selected = options.find(item => item.value === value)
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      item =>
        item.label.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q) ||
        (item.description?.toLowerCase().includes(q) ?? false),
    )
  }, [options, query])

  const styleWidth = typeof width === 'number' ? `${width}px` : width
  const sizeCls = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm'
  const variantCls =
    variant === 'ghost'
      ? 'border-transparent bg-transparent hover:bg-surface-hover'
      : 'border-border bg-card shadow-2xs hover:border-foreground/18 hover:bg-surface-hover/50'

  const displayNode = selected
    ? renderValue
      ? renderValue(selected)
      : selected.label
    : placeholder

  return (
    <div style={styleWidth ? { width: styleWidth } : undefined} className={cn('min-w-0', className)}>
      {label && (
        <label
          htmlFor={id}
          className={isLabelHidden ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-foreground'}
        >
          {label}
        </label>
      )}
      <Popover
        open={open}
        onOpenChange={next => {
          setOpen(next)
          if (!next) setQuery('')
        }}
      >
        <PopoverTrigger>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={isLabelHidden ? label : undefined}
            className={cn(
              'inline-flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border text-left font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50',
              sizeCls,
              variantCls,
              selected ? 'text-foreground' : 'text-ink-secondary',
              controlClassName,
            )}
          >
            <span className="min-w-0 flex-1 truncate">{displayNode}</span>
            <span className="flex shrink-0 items-center gap-1 text-ink-tertiary">
              {hasClear && selected && !disabled && (
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`清除${label ?? '选择'}`}
                  onClick={e => {
                    e.stopPropagation()
                    onChange?.('')
                  }}
                  className="inline-flex size-4 items-center justify-center rounded hover:bg-muted hover:text-foreground"
                >
                  <X size={12} />
                </span>
              )}
              <ChevronDown size={14} className={cn('transition-transform duration-150', open && 'rotate-180')} />
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          style={styleWidth && styleWidth !== '100%' ? { minWidth: styleWidth } : undefined}
          className="w-[max(var(--radix-popover-trigger-width),14rem)] max-w-[min(92vw,24rem)] p-1.5"
        >
          {hasSearch && (
            <div className="mb-1.5 flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5">
              <Search size={13} className="shrink-0 text-ink-tertiary" />
              <input
                type="text"
                autoFocus
                placeholder={searchPlaceholder}
                defaultValue=""
                onCompositionStart={() => {
                  composing.current = true
                }}
                onCompositionEnd={e => {
                  composing.current = false
                  setQuery(e.currentTarget.value)
                }}
                onChange={e => {
                  if (!composing.current) setQuery(e.currentTarget.value)
                }}
                className="h-8 w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-ink-tertiary"
              />
            </div>
          )}
          <div className="max-h-64 overflow-y-auto overscroll-contain">
            {filtered.length === 0 ? (
              <p className="py-5 text-center text-xs text-ink-tertiary">{emptySearchText}</p>
            ) : (
              <ul role="listbox" className="space-y-0.5">
                {filtered.map(item => {
                  const isCurrent = item.value === value
                  return (
                    <li key={item.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isCurrent}
                        disabled={item.disabled}
                        onClick={() => {
                          onChange?.(item.value)
                          setOpen(false)
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50',
                          isCurrent && 'bg-primary/8 font-medium text-primary',
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{item.label}</div>
                          {item.description && (
                            <div className="truncate text-[11px] text-ink-tertiary">{item.description}</div>
                          )}
                        </div>
                        {isCurrent && <Check size={14} className="shrink-0 text-primary" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
