import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ActiveFilter = {
  key: string
  label: string
  value: string
  onClear: () => void
}

export function ActiveFilters({ items, className }: { items: ActiveFilter[]; className?: string }) {
  if (items.length === 0) return null
  return (
    <ul aria-label="已选筛选条件" className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {items.map(item => (
        <li key={item.key}>
          <Badge size="sm" color="blue" className="gap-1 pr-1">
            <span>{item.label} · {item.value}</span>
            <button
              type="button"
              aria-label={`清除筛选 ${item.label} ${item.value}`}
              onClick={item.onClear}
              className="inline-flex size-4 cursor-pointer items-center justify-center rounded-sm hover:bg-primary/15"
            >
              <X size={11} />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  )
}

export function ClearAll({ onClear, className }: { onClear: () => void; className?: string }) {
  return <Button label="清除全部" variant="ghost" size="sm" onClick={onClear} className={className} />
}
