import { Command as CommandPrimitive } from 'cmdk'
import { Search } from 'lucide-react'
import type * as React from 'react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Dialog as RadixDialog } from 'radix-ui'
import { cn } from '@/lib/utils'

export function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        'flex h-full w-full flex-col overflow-hidden rounded-2xl bg-popover text-popover-foreground',
        className,
      )}
      {...props}
    />
  )
}

export function CommandDialog({
  open,
  onOpenChange,
  title = '命令面板',
  width,
  children,
  shouldFilter = false,
  value,
  onValueChange,
  onEscapeKeyDown,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  width?: string | number
  children: React.ReactNode
  shouldFilter?: boolean
  value?: string
  onValueChange?: (value: string) => void
  onEscapeKeyDown?: React.ComponentProps<typeof RadixDialog.Content>['onEscapeKeyDown']
}) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <DialogContent width={width ?? '44rem'} className="p-0" onEscapeKeyDown={onEscapeKeyDown}>
        <RadixDialog.Title className="sr-only">{title}</RadixDialog.Title>
        <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
        <Command shouldFilter={shouldFilter} value={value} onValueChange={onValueChange} className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-ink-tertiary">
          {children}
        </Command>
      </DialogContent>
    </RadixDialog.Root>
  )
}

export function CommandInput({
  className,
  leading,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input> & { leading?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-border px-4" cmdk-input-wrapper="">
      {leading ?? <Search className="size-4 shrink-0 text-ink-tertiary" aria-hidden />}
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          'flex h-12 w-full bg-transparent py-3 text-sm text-foreground outline-none placeholder:text-ink-tertiary disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    </div>
  )
}

export function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn('max-h-[min(56dvh,28rem)] overflow-y-auto overscroll-contain p-1.5', className)}
      {...props}
    />
  )
}

export function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn('py-8 text-center text-sm text-ink-secondary', className)}
      {...props}
    />
  )
}

export function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn('overflow-hidden p-1 text-foreground', className)}
      {...props}
    />
  )
}

export function CommandItem({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        'relative flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm outline-none select-none transition-colors data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Dialog }
