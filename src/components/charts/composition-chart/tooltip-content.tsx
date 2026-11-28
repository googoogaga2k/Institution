import { cn } from '@/lib/utils'
import { useCompositionChart } from './context'

export function CompositionTooltipContent({ className }: { className?: string }) {
  const { column, formatValue, t } = useCompositionChart()
  if (!column) return null
  return (
    <span className={cn('tabular flex w-64 max-w-full min-w-0 flex-col gap-1', className)}>
      <span className="text-xs opacity-75">{column.id}</span>
      {column.valid ? (
        column.segments.map(row => (
          <span key={row.id} className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
            <span className="min-w-0 flex-1 truncate text-xs">{row.name}</span>
            <span className="shrink-0 text-xs">{formatValue(row.value ?? 0)}</span>
            <span className="w-12 shrink-0 text-right text-xs font-semibold">{row.share.toFixed(1)}%</span>
          </span>
        ))
      ) : (
        <span>{t('incomplete')}</span>
      )}
    </span>
  )
}
