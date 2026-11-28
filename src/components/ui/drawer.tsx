import { X } from 'lucide-react'
import type * as React from 'react'
import { Drawer as VaulDrawer } from 'vaul'
import { cn } from '@/lib/utils'

export function Drawer({
  open,
  isOpen,
  onOpenChange,
  side = 'end',
  direction,
  width = '40rem',
  label,
  children,
  className,
}: {
  open?: boolean
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  side?: 'start' | 'end' | 'left' | 'right' | 'bottom'
  direction?: 'left' | 'right' | 'bottom' | 'top'
  width?: string | number
  hasScrim?: boolean
  label?: string
  children: React.ReactNode
  className?: string
}) {
  const dir: 'left' | 'right' | 'bottom' | 'top' =
    direction ?? (side === 'start' || side === 'left' ? 'left' : side === 'bottom' ? 'bottom' : 'right')

  const isHorizontal = dir === 'left' || dir === 'right'
  const resolvedWidth = typeof width === 'number' ? `${width}px` : width

  return (
    <VaulDrawer.Root
      open={open ?? isOpen}
      onOpenChange={onOpenChange}
      direction={dir}
      handleOnly={isHorizontal}
    >
      <VaulDrawer.Portal>
        <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-black/38 backdrop-blur-[2px]" />
        <VaulDrawer.Content
          aria-label={label}
          style={isHorizontal ? { maxWidth: resolvedWidth } : undefined}
          className={cn(
            'fixed z-50 flex flex-col bg-popover text-popover-foreground shadow-2xl outline-none',
            dir === 'right' && 'inset-y-0 right-0 w-full border-l border-border',
            dir === 'left' && 'inset-y-0 left-0 w-full border-r border-border',
            dir === 'bottom' && 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl border-t border-border',
            className,
          )}
        >
          <VaulDrawer.Title className="sr-only">{label ?? '侧边栏'}</VaulDrawer.Title>
          <VaulDrawer.Description className="sr-only">{label ?? '详情抽屉'}</VaulDrawer.Description>
          {children}
        </VaulDrawer.Content>
      </VaulDrawer.Portal>
    </VaulDrawer.Root>
  )
}

export function DrawerHeader({
  title,
  subtitle,
  startContent,
  endContent,
  hasDivider = true,
  onOpenChange,
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  startContent?: React.ReactNode
  endContent?: React.ReactNode
  hasDivider?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
}) {
  return (
    <header
      className={cn(
        'flex shrink-0 items-center justify-between gap-3 bg-popover px-5 py-4',
        hasDivider && 'border-b border-border',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        {startContent}
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-xs text-ink-secondary">{subtitle}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {endContent}
        <button
          type="button"
          aria-label="关闭抽屉"
          onClick={() => onOpenChange?.(false)}
          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X size={17} />
        </button>
      </div>
    </header>
  )
}
