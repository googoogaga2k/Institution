import type { CSSProperties } from 'react'
import { Skeleton as BaseSkeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export function Skeleton({
  className,
  style,
  'aria-label': label,
}: {
  className?: string
  style?: CSSProperties
  index?: number
  'aria-label'?: string
}) {
  return (
    <BaseSkeleton
      className={cn('h-4 w-full min-w-0', className)}
      style={style}
      aria-hidden={label ? undefined : true}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-busy={label ? true : undefined}
    />
  )
}

function MetricCards({ count }: { count: number }) {
  return (
    <section className={cn('grid grid-cols-2 gap-3', count === 4 ? 'xl:grid-cols-4' : count === 3 && 'sm:grid-cols-3')}>
      {Array.from({ length: count }, (_, i) => (
        <article key={i} className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-xs">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-3 w-3/5" />
        </article>
      ))}
    </section>
  )
}

export function TableRowsSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <section aria-label="正在加载列表" aria-busy="true" className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      {Array.from({ length: rows + 1 }, (_, row) => (
        <section
          key={row}
          aria-hidden
          className={cn('flex items-center gap-4 border-b border-border/60 px-4 last:border-0', row ? 'h-11' : 'h-10 bg-muted/40')}
        >
          {Array.from({ length: columns }, (_, col) => (
            <section key={col} className={cn('min-w-0 flex-1', col === 0 && 'grow-2', col >= 4 && 'hidden sm:block')}>
              <Skeleton className={cn('h-3 max-w-full', col ? 'ms-auto w-12' : row ? 'w-28' : 'w-16')} />
            </section>
          ))}
        </section>
      ))}
    </section>
  )
}

export function PlazaCardsSkeleton() {
  return (
    <section aria-label="正在加载卡片" aria-busy="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map(i => (
        <article key={i} className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs">
          <section className="flex items-center gap-2">
            <Skeleton className="size-9 rounded-full" />
            <Skeleton className="h-4 w-1/2" />
          </section>
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-3 w-1/3" />
        </article>
      ))}
    </section>
  )
}

export function PlazaSkeleton() {
  return (
    <section aria-busy="true" aria-label="正在加载广场" className="space-y-5 py-5">
      <section className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="hidden h-48 rounded-xl lg:block" />
        <Skeleton className="hidden h-48 rounded-xl lg:block" />
      </section>
      <Skeleton className="h-24 rounded-xl" />
      <PlazaCardsSkeleton />
    </section>
  )
}

export function OverviewSkeleton() {
  return (
    <section aria-busy="true" aria-label="正在加载经营概览" className="space-y-4 py-4">
      <MetricCards count={4} />
      <section className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </section>
    </section>
  )
}

export function TableSkeleton({ rows = 6, columns = 5, cards = 0 }: { rows?: number; columns?: number; cards?: number }) {
  return (
    <section aria-busy="true" aria-label="正在加载页面" className="space-y-4 py-5">
      <Skeleton className="h-7 w-36" />
      {cards > 0 && <MetricCards count={cards} />}
      <Skeleton className="h-8 w-48" />
      <TableRowsSkeleton rows={rows} columns={columns} />
    </section>
  )
}

export function DetailSkeleton() {
  return (
    <section aria-busy="true" aria-label="正在加载详情" className="space-y-4 py-5">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-8 w-56" />
      <MetricCards count={4} />
      <Skeleton className="h-60 rounded-xl" />
      <TableRowsSkeleton rows={4} />
    </section>
  )
}
