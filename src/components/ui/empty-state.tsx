import { Inbox } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export function EmptyState({
  title,
  description,
  icon,
  actions,
  headingLevel = 3,
  size = 'default',
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  actions?: React.ReactNode
  headingLevel?: 2 | 3 | 4
  size?: 'default' | 'compact'
  className?: string
}) {
  const Heading = `h${headingLevel}` as const
  const compact = size === 'compact'

  return (
    <div
      data-slot="empty-state"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-2 py-6' : 'gap-3 py-10',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-xl border border-border bg-muted/60 text-ink-tertiary',
          compact ? 'size-9 [&_svg]:size-4' : 'size-11 [&_svg]:size-5',
        )}
        aria-hidden
      >
        {icon ?? <Inbox />}
      </div>
      <div className="max-w-md space-y-1">
        <Heading className={cn('font-semibold text-foreground', compact ? 'text-sm' : 'text-base')}>
          {title}
        </Heading>
        {description && (
          <p className="text-xs leading-relaxed text-ink-secondary">{description}</p>
        )}
      </div>
      {actions && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  )
}
