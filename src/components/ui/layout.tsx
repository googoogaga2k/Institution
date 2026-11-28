import type * as React from 'react'
import { cn } from '@/lib/utils'
import type { ResizableProps } from '@/components/ui/resizable'

const paddingCls: Record<number, string> = {
  0: 'p-0',
  2: 'p-2',
  3: 'p-3',
  4: 'p-4',
  5: 'p-5',
  6: 'p-6',
}

export function Layout({
  header,
  content,
  footer,
  end,
  padding = 0,
  height,
  defaultHasDividers = false,
  className,
}: {
  header?: React.ReactNode
  content: React.ReactNode
  footer?: React.ReactNode
  end?: React.ReactNode
  padding?: 0 | 2 | 3 | 4 | 5 | 6
  height?: 'fill' | 'auto'
  defaultHasDividers?: boolean
  className?: string
}) {
  return (
    <div
      data-dividers={defaultHasDividers || undefined}
      className={cn(
        'flex min-h-0 min-w-0 flex-1',
        height === 'fill' && 'h-full',
        end ? 'flex-row' : 'flex-col',
        paddingCls[padding],
        className,
      )}
    >
      {end ? (
        <>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {header}
            {content}
            {footer}
          </div>
          {end}
        </>
      ) : (
        <>
          {header}
          {content}
          {footer}
        </>
      )}
    </div>
  )
}

export function LayoutHeader({
  padding = 4,
  hasDivider = false,
  children,
  className,
}: {
  padding?: 0 | 2 | 3 | 4 | 5 | 6
  hasDivider?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'shrink-0',
        paddingCls[padding],
        hasDivider && 'border-b border-border',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function LayoutContent({
  id,
  role,
  label,
  padding = 0,
  isScrollable = true,
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  label?: string
  padding?: 0 | 2 | 3 | 4 | 5 | 6
  isScrollable?: boolean
}) {
  return (
    <div
      id={id}
      role={role}
      aria-label={label}
      className={cn(
        'min-h-0 min-w-0 flex-1',
        isScrollable && 'overflow-y-auto overscroll-contain',
        paddingCls[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function LayoutFooter({
  padding = 3,
  hasDivider = true,
  children,
  className,
}: {
  padding?: 0 | 2 | 3 | 4 | 5 | 6
  hasDivider?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'shrink-0',
        paddingCls[padding],
        hasDivider && 'border-t border-border',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function LayoutPanel({
  resizable,
  role = 'complementary',
  label,
  padding = 0,
  children,
  className,
}: {
  resizable?: ResizableProps
  role?: string
  label?: string
  padding?: 0 | 2 | 3 | 4 | 5 | 6
  children: React.ReactNode
  className?: string
}) {
  return (
    <aside
      role={role}
      aria-label={label}
      style={resizable ? { width: resizable.size } : undefined}
      className={cn(
        'min-h-0 shrink-0 overflow-y-auto overscroll-contain bg-card',
        paddingCls[padding],
        className,
      )}
    >
      {children}
    </aside>
  )
}
