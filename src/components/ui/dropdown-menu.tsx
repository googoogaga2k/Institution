import { ChevronDown } from 'lucide-react'
import { DropdownMenu as RadixDropdown } from 'radix-ui'
import type * as React from 'react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface DropdownMenuItemConfig {
  label: React.ReactNode
  icon?: React.ReactNode
  disabled?: boolean
  destructive?: boolean
  onClick?: () => void
}

export function DropdownMenu({
  button,
  trigger,
  hasChevron = false,
  items,
  align = 'end',
  className,
}: {
  button?: Omit<ButtonProps, 'children'>
  trigger?: React.ReactNode
  hasChevron?: boolean
  items: DropdownMenuItemConfig[]
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  return (
    <RadixDropdown.Root>
      <RadixDropdown.Trigger asChild>
        {trigger ?? (
          <Button
            variant={button?.variant ?? 'secondary'}
            size={button?.size ?? 'md'}
            {...button}
            endContent={
              hasChevron ? (
                <ChevronDown size={14} className="text-ink-tertiary" aria-hidden />
              ) : (
                button?.endContent
              )
            }
          />
        )}
      </RadixDropdown.Trigger>
      <RadixDropdown.Portal>
        <RadixDropdown.Content
          align={align}
          sideOffset={6}
          className={cn(
            'z-50 min-w-44 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            className,
          )}
        >
          {items.map((item, idx) => (
            <RadixDropdown.Item
              key={idx}
              disabled={item.disabled}
              onSelect={() => item.onClick?.()}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium outline-none select-none transition-colors data-[highlighted]:bg-surface-hover data-[disabled]:pointer-events-none data-[disabled]:opacity-45',
                item.destructive ? 'text-destructive data-[highlighted]:bg-destructive/10' : 'text-foreground',
              )}
            >
              {item.icon}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </RadixDropdown.Item>
          ))}
        </RadixDropdown.Content>
      </RadixDropdown.Portal>
    </RadixDropdown.Root>
  )
}
