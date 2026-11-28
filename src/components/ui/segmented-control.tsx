import { motion } from 'motion/react'
import * as React from 'react'
import { cn } from '@/lib/utils'

type SegmentedContextValue = {
  value?: string
  onChange?: (value: string) => void
  layoutId: string
  size: 'sm' | 'md'
}

const SegmentedContext = React.createContext<SegmentedContextValue | null>(null)

export function SegmentedControl({
  value,
  onChange,
  size = 'sm',
  label,
  isLabelHidden,
  children,
  className,
}: {
  value?: string
  onChange?: (value: string) => void
  size?: 'sm' | 'md'
  label?: string
  isLabelHidden?: boolean
  children: React.ReactNode
  className?: string
}) {
  const layoutId = React.useId()
  return (
    <SegmentedContext.Provider value={{ value, onChange, layoutId, size }}>
      <div
        role="radiogroup"
        aria-label={isLabelHidden || label ? label : undefined}
        className={cn(
          'inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-muted p-0.5',
          className,
        )}
      >
        {children}
      </div>
    </SegmentedContext.Provider>
  )
}

export function SegmentedControlItem({
  value,
  label,
  icon,
  children,
  className,
}: {
  value: string
  label?: React.ReactNode
  icon?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  const ctx = React.useContext(SegmentedContext)
  const selected = ctx?.value === value
  const size = ctx?.size ?? 'sm'

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => ctx?.onChange?.(value)}
      className={cn(
        'relative inline-flex cursor-pointer items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
        selected ? 'text-foreground' : 'text-ink-secondary hover:text-foreground',
        className,
      )}
    >
      {selected && (
        <motion.span
          layoutId={ctx?.layoutId ?? 'segmented-pill'}
          transition={{ type: 'spring', stiffness: 500, damping: 38 }}
          className="absolute inset-0 rounded-md border border-border/80 bg-card shadow-2xs"
          aria-hidden
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {icon}
        {children ?? label}
      </span>
    </button>
  )
}
