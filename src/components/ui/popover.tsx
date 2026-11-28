import { Popover as RadixPopover } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const PopoverAnchor = RadixPopover.Anchor

export function PopoverTrigger({
  asChild = true,
  ...props
}: React.ComponentProps<typeof RadixPopover.Trigger>) {
  return <RadixPopover.Trigger asChild={asChild} {...props} />
}

export function PopoverContent({
  className,
  align = 'start',
  sideOffset = 6,
  children,
  ...props
}: React.ComponentProps<typeof RadixPopover.Content>) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'z-50 w-72 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg outline-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-1.5 data-[side=top]:slide-in-from-bottom-1.5',
          className,
        )}
        {...props}
      >
        {children}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  )
}

export interface PopoverProps {
  open?: boolean
  isOpen?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: React.ReactNode
  content?: React.ReactNode
  children?: React.ReactNode
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
  contentClassName?: string
}

export function Popover({
  open,
  isOpen,
  defaultOpen,
  onOpenChange,
  trigger,
  content,
  children,
  align = 'start',
  side = 'bottom',
  contentClassName,
}: PopoverProps) {
  const controlledOpen = open ?? isOpen
  if (trigger || content) {
    return (
      <RadixPopover.Root open={controlledOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
        {trigger && <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>}
        <PopoverContent align={align} side={side} className={contentClassName}>
          {content ?? children}
        </PopoverContent>
      </RadixPopover.Root>
    )
  }
  return (
    <RadixPopover.Root open={controlledOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {children}
    </RadixPopover.Root>
  )
}
