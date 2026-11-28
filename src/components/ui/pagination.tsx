import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

function pageSequence(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: (number | 'ellipsis')[] = [1]
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)
  if (left > 2) pages.push('ellipsis')
  for (let i = left; i <= right; i += 1) pages.push(i)
  if (right < total - 1) pages.push('ellipsis')
  pages.push(total)
  return pages
}

export function Pagination({
  page,
  totalPages: explicitTotalPages,
  totalItems,
  pageSize = 20,
  onChange,
  label = '分页导航',
  variant = 'default',
  size = 'md',
  className,
}: {
  page: number
  totalPages?: number
  totalItems?: number
  pageSize?: number
  onChange: (page: number) => void
  label?: string
  variant?: 'default' | 'compact' | 'pages'
  size?: 'sm' | 'md'
  className?: string
}) {
  const totalPages =
    explicitTotalPages ??
    (totalItems !== undefined ? Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize))) : 1)
  if (totalPages <= 1) return null
  const btnCls = size === 'sm' ? 'h-7 min-w-7 px-2 text-xs' : 'h-8 min-w-8 px-2.5 text-xs'

  if (variant === 'compact') {
    return (
      <nav aria-label={label} className={cn('flex items-center justify-between gap-2 pt-2', className)}>
        <span className="tabular text-xs text-ink-secondary">
          第 {page} / {totalPages} 页
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            aria-label="上一页"
            onClick={() => onChange(page - 1)}
            className={cn(
              btnCls,
              'inline-flex cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground shadow-2xs transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-45',
            )}
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            aria-label="下一页"
            onClick={() => onChange(page + 1)}
            className={cn(
              btnCls,
              'inline-flex cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground shadow-2xs transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-45',
            )}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </nav>
    )
  }

  const items = pageSequence(page, totalPages)
  return (
    <nav aria-label={label} className={cn('flex flex-wrap items-center justify-center gap-1', className)}>
      <button
        type="button"
        disabled={page <= 1}
        aria-label="上一页"
        onClick={() => onChange(page - 1)}
        className={cn(
          btnCls,
          'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-card text-ink-secondary shadow-2xs transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-45',
        )}
      >
        <ChevronLeft size={14} />
      </button>
      {items.map((item, idx) =>
        item === 'ellipsis' ? (
          <span key={`e-${idx}`} className={cn(btnCls, 'inline-flex items-center justify-center text-ink-tertiary')} aria-hidden>
            <MoreHorizontal size={14} />
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
            className={cn(
              btnCls,
              'tabular inline-flex cursor-pointer items-center justify-center rounded-lg border font-medium transition-colors',
              item === page
                ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                : 'border-border bg-card text-ink-secondary shadow-2xs hover:bg-surface-hover hover:text-foreground',
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        disabled={page >= totalPages}
        aria-label="下一页"
        onClick={() => onChange(page + 1)}
        className={cn(
          btnCls,
          'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-border bg-card text-ink-secondary shadow-2xs transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-45',
        )}
      >
        <ChevronRight size={14} />
      </button>
    </nav>
  )
}
