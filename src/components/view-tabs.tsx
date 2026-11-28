import type { HTMLAttributes, ReactNode } from 'react'
import { Tab, TabList } from '@/components/ui/tabs'

export function ViewTabs<T extends string>({
  value,
  items,
  onSelect,
  className,
  size = 'sm',
  label,
  panelId,
  variant = 'line',
  overflow = 'scroll',
}: {
  value: T
  items: readonly { value: T; label: string; endContent?: ReactNode }[]
  onSelect: (value: T) => void
  size?: 'sm' | 'md' | 'lg'
  label: string
  panelId: string
  className?: string
  variant?: 'line' | 'pill'
  overflow?: 'scroll' | 'wrap'
}) {
  return (
    <TabList
      value={value}
      onChange={next => onSelect(next as T)}
      size={size}
      variant={variant}
      overflow={overflow}
      aria-label={label}
      hasDivider={variant === 'line' && !className?.includes('border-b-0')}
      className={className}
    >
      {items.map(item => (
        <Tab
          key={item.value}
          id={panelId + '-' + item.value}
          panelId={panelId}
          value={item.value}
          label={item.label}
          endContent={item.endContent}
        />
      ))}
    </TabList>
  )
}

export function ViewTabPanel({ id, value, ...props }: Omit<HTMLAttributes<HTMLDivElement>, 'id'> & { id: string; value: string }) {
  return <div id={id} role="tabpanel" aria-labelledby={id + '-' + value} tabIndex={0} {...props} />
}
