import { HelpCircle } from 'lucide-react'
import { Tooltip as RadixTooltip } from 'radix-ui'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export function TooltipProvider({
  delayDuration = 180,
  ...props
}: React.ComponentProps<typeof RadixTooltip.Provider>) {
  return <RadixTooltip.Provider delayDuration={delayDuration} {...props} />
}

export function TooltipRoot(props: React.ComponentProps<typeof RadixTooltip.Root>) {
  return <RadixTooltip.Root {...props} />
}

export function TooltipTrigger(props: React.ComponentProps<typeof RadixTooltip.Trigger>) {
  return <RadixTooltip.Trigger {...props} />
}

export function TooltipContent({
  className,
  sideOffset = 6,
  children,
  ...props
}: React.ComponentProps<typeof RadixTooltip.Content>) {
  return (
    <RadixTooltip.Portal>
      <RadixTooltip.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-w-xs rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs leading-relaxed text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
          className,
        )}
        {...props}
      >
        {children}
      </RadixTooltip.Content>
    </RadixTooltip.Portal>
  )
}

export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
}: {
  content: React.ReactNode
  children: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  if (!content) return <>{children}</>
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <TooltipContent side={side} align={align} className={className}>
        {content}
      </TooltipContent>
    </RadixTooltip.Root>
  )
}

export function InfoTip({
  label = '说明',
  content,
  size = 'sm',
  side = 'top',
  className,
}: {
  label?: string
  content: React.ReactNode
  size?: 'xsm' | 'sm' | 'md'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
}) {
  const iconSize = size === 'xsm' ? 13 : size === 'sm' ? 14 : 16
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex shrink-0 cursor-help items-center justify-center rounded-full p-0.5 text-ink-tertiary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
            className,
          )}
        >
          <HelpCircle size={iconSize} aria-hidden />
        </button>
      </RadixTooltip.Trigger>
      <TooltipContent side={side} className="max-w-72">
        {content}
      </TooltipContent>
    </RadixTooltip.Root>
  )
}
