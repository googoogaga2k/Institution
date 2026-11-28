import { motion } from 'motion/react'
import { Tabs as RadixTabs } from 'radix-ui'
import * as React from 'react'
import { cn } from '@/lib/utils'

type TabContextValue = {
  value?: string
  layoutId: string
  size: 'sm' | 'md' | 'lg'
  variant: 'line' | 'pill'
}

const TabContext = React.createContext<TabContextValue | null>(null)

export function TabList({
  value,
  onChange,
  size = 'md',
  overflow,
  hasDivider = true,
  variant = 'line',
  children,
  className,
  ...props
}: Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> & {
  value?: string
  onChange?: (value: string) => void
  size?: 'sm' | 'md' | 'lg'
  overflow?: 'scroll' | 'wrap'
  hasDivider?: boolean
  /** line：下划线页签；pill：胶囊页签（选中为主色浅底） */
  variant?: 'line' | 'pill'
}) {
  const layoutId = React.useId()
  return (
    <TabContext.Provider value={{ value, layoutId, size, variant }}>
      <RadixTabs.Root asChild value={value} onValueChange={onChange} activationMode="manual">
        <RadixTabs.List
          className={cn(
            'relative flex items-center',
            variant === 'pill' ? 'gap-1.5' : 'gap-4',
            variant === 'line' && hasDivider && 'border-b border-border',
            overflow === 'scroll' ? 'scroll-fade-x overflow-x-auto' : 'flex-wrap',
            className,
          )}
          {...props}
        >
          {children}
        </RadixTabs.List>
      </RadixTabs.Root>
    </TabContext.Provider>
  )
}

export function Tab({
  id,
  panelId,
  value,
  label,
  endContent,
  children,
  className,
}: {
  id?: string
  panelId?: string
  value: string
  label?: React.ReactNode
  endContent?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  const ctx = React.useContext(TabContext)
  const selected = ctx?.value === value
  const size = ctx?.size ?? 'md'
  const pill = (ctx?.variant ?? 'line') === 'pill'

  return (
    <RadixTabs.Trigger value={value} id={id} aria-controls={panelId}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        pill ? 'rounded-md px-3 py-1.5 text-xs font-medium' : 'pb-2.5 font-medium',
        pill
          ? (selected ? 'bg-primary/12 font-semibold text-primary' : 'text-ink-secondary hover:bg-surface-hover hover:text-foreground')
          : cn(size === 'sm' ? 'text-xs' : 'text-sm', selected ? 'text-primary' : 'text-ink-secondary hover:text-foreground'),
        className,
      )}
    >
      <span>{children ?? label}</span>
      {endContent !== undefined && endContent !== null && (
        <span
          className={cn(
            'tabular text-[11px] leading-none font-medium',
            pill ? 'rounded px-1.5 py-0.5 bg-muted-foreground/12 text-ink-tertiary' : 'rounded-full px-1.5 py-0.5',
            !pill && (selected ? 'bg-primary/12 text-primary' : 'bg-muted text-ink-tertiary'),
          )}
        >
          {endContent}
        </span>
      )}
      {selected && !pill && (
        <motion.span
          layoutId={ctx?.layoutId ?? 'tab-indicator'}
          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
          aria-hidden
        />
      )}
    </RadixTabs.Trigger>
  )
}
