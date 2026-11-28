import { Tooltip } from '@/components/ui/tooltip'

export function ColumnDistribution({ items, label, max, formatValue, showValues = false }: {
  items: readonly { label: string; value: number | null; emphasized?: boolean }[]
  label: string
  max: number
  formatValue: (value: number) => string
  showValues?: boolean
}) {
  return <ul aria-label={label} className="flex min-w-0 gap-1.5">
    {items.map(item => {
      const value = item.value == null ? '暂无观测' : formatValue(item.value)
      return <li key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center" aria-label={item.label + ' · ' + value}>
        {showValues && <span className="whitespace-nowrap text-[11px] tabular-nums">{value}</span>}
        <Tooltip content={item.label + ' · ' + value}>
          <span className="relative flex h-14 w-full items-end justify-center border-b border-border/70" tabIndex={0} aria-label={item.label + ' · ' + value}>
            {item.value != null && <span aria-hidden className={'block w-[64%] max-w-7 rounded-t-sm ' +
              (item.emphasized ? 'bg-primary' : 'bg-primary/30')} style={{ height: item.value === 0 ? '1px' : Math.min(100, item.value / Math.max(1, max) * 100) + '%' }} />}
          </span>
        </Tooltip>
        {showValues && <span className="text-[10px] leading-tight text-muted-foreground">{item.label}</span>}
      </li>
    })}
  </ul>
}
