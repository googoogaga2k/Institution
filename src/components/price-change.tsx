import { pct, tone } from '@/lib/format'
import { cn } from '@/lib/utils'

const layout = 'inline-flex items-center justify-end gap-0.5 whitespace-nowrap tabular'
const iconLayout = 'size-[1em] shrink-0'

// Lucide Arrow Up / Arrow Down.
const paths = { up: 'M12 19V5m-7 7 7-7 7 7', down: 'M12 5v14m-7-7 7 7 7-7' }

function presentation(value: number | null | undefined) {
  const direction: keyof typeof paths | null = value == null || !Number.isFinite(value) || value === 0
    ? null : value > 0 ? 'up' : 'down'
  const label = pct(value)
  const tiny = direction !== null && label === '0.00%'
  return { direction, label: tiny ? '<0.01%' : label, tiny }
}

export function PriceChange({ value, className }: { value: number | null | undefined; className?: string }) {
  const { direction, label, tiny } = presentation(value)
  return (
    <span data-price-change={direction ?? 'neutral'} className={cn(layout, tone(value), className)}>
      {tiny && <span className="sr-only">{direction === 'up' ? '上涨' : '下跌'}</span>}
      {direction && (
        <svg aria-hidden="true" className={iconLayout} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={paths[direction]} />
        </svg>
      )}
      {label}
    </span>
  )
}
