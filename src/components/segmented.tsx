import type { ReactNode } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  className,
  label = '切换',
}: {
  value: T
  options: { value: T; label: string; icon?: ReactNode }[]
  onChange: (value: T) => void
  className?: string
  label?: string
}) {
  return (
    <SegmentedControl
      label={label}
      size="sm"
      value={String(value)}
      onChange={next => {
        const match = options.find(option => String(option.value) === next)
        if (match) onChange(match.value)
      }}
      className={className}
    >
      {options.map(option => (
        <SegmentedControlItem
          key={String(option.value)}
          value={String(option.value)}
          label={option.label}
          icon={option.icon}
        />
      ))}
    </SegmentedControl>
  )
}
