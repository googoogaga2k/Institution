import { X } from 'lucide-react'
import { Dialog as RadixDialog } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const DialogTrigger = RadixDialog.Trigger
export const DialogClose = RadixDialog.Close

export function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof RadixDialog.Overlay>) {
  return (
    <RadixDialog.Overlay
      className={cn(
        'fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] animate-in fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
        className,
      )}
      {...props}
    />
  )
}

export function DialogContent({
  className,
  children,
  width,
  style,
  ...props
}: React.ComponentProps<typeof RadixDialog.Content> & { width?: string | number }) {
  return (
    <RadixDialog.Portal>
      <DialogOverlay />
      <RadixDialog.Content
        style={{ maxWidth: width, ...style }}
        className={cn(
          'fixed top-1/2 left-1/2 z-50 flex max-h-[min(88dvh,60rem)] w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl outline-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          className,
        )}
        {...props}
      >
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  )
}

export function Dialog({
  open,
  isOpen,
  onOpenChange,
  label,
  title,
  width,
  children,
  className,
  trigger,
}: {
  open?: boolean
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  label?: string
  title?: React.ReactNode
  width?: string | number
  maxHeight?: string
  padding?: number
  hasScrim?: boolean
  children: React.ReactNode
  className?: string
  trigger?: React.ReactElement
}) {
  return (
    <RadixDialog.Root open={open ?? isOpen} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent width={width} aria-label={label} className={className}>
        <RadixDialog.Title className="sr-only">{title ?? label ?? '对话框'}</RadixDialog.Title>
        <RadixDialog.Description className="sr-only">{label ?? '对话框内容'}</RadixDialog.Description>
        {children}
      </DialogContent>
    </RadixDialog.Root>
  )
}

export function ModalHeader({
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
          aria-label="关闭"
          onClick={() => onOpenChange?.(false)}
          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X size={17} />
        </button>
      </div>
    </header>
  )
}

export const DialogHeader = ModalHeader
