import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Sparkline } from '@/components/charts'
import { AnimatedNumber } from '@/components/ui/number-flow'
import { wan } from '@/data/market'
import { EMPTY, num, signed as signedNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

const SPARK_HEIGHT = 30

const STRIP_COLUMNS: Record<number, string> = {
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'lg:grid-cols-4',
}

export function MetricStrip({
  children,
  columns = 3,
  label = '关键指标',
  className,
}: {
  children: ReactNode
  columns?: 2 | 3 | 4
  label?: string
  className?: string
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border shadow-xs',
        STRIP_COLUMNS[columns],
        className,
      )}
    >
      {children}
    </section>
  )
}

/** 数据弹窗的摘要带：窄屏保留横排，给下方的明细留出阅读空间。 */
export function DialogMetricStrip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <MetricStrip
      label={label}
      className="grid-cols-3 max-sm:[&>div]:px-2 max-sm:[&>div]:py-2 max-sm:[&_svg]:hidden max-sm:[&_.tabular]:text-base max-sm:[&_.min-h-9]:min-h-6"
    >
      {children}
    </MetricStrip>
  )
}

export function MetricCard({
  label,
  value,
  note,
  tone,
  icon,
  action,
  extra,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  tone?: string
  icon: ReactNode
  action?: ReactNode
  extra?: ReactNode
}) {
  return (
    <div className="group @container relative flex min-w-0 flex-col bg-card px-3.5 py-3.5 transition-colors hover:bg-surface-hover/70 focus-within:bg-surface-hover sm:px-5 sm:py-4">
      <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground/72">
        <span
          className="inline-flex size-5 shrink-0 items-center justify-center text-ink-secondary [&>svg]:size-3.5"
          aria-hidden="true"
        >
          {icon}
        </span>
        <span className="card-title-art">{label}</span>
        {action && (
          <ArrowUpRight
            aria-hidden
            className="ml-auto size-3.5 shrink-0 text-ink-tertiary transition-[color,translate] duration-150 group-hover:text-primary motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
          />
        )}
      </div>
      <div className="mt-2 flex min-h-9 min-w-0 items-center gap-2">
        <div
          className={cn(
            'flex shrink-0 items-center text-kpi font-bold tracking-tight whitespace-nowrap tabular text-foreground',
            value === EMPTY ? 'text-ink-tertiary' : tone,
          )}
        >
          {value}
        </div>
        {extra && (
          <div className="relative z-10 ml-auto hidden w-26 min-w-0 shrink flex-col empty:hidden @min-[11rem]:flex">
            {extra}
          </div>
        )}
      </div>
      {note && <span className="mt-1.5 block w-full text-xs text-ink-tertiary">{note}</span>}
      {action}
    </div>
  )
}

/** 稀疏序列只连接已观察值，横向位置仍对应原采样顺序。 */
export function MetricSpark({
  data,
  dates,
  label,
  formatValue,
}: {
  data: readonly (number | null)[]
  dates: readonly string[]
  label: string
  formatValue: (value: number) => string
}) {
  const observed = data.filter(value => value !== null && Number.isFinite(value)).length
  if (observed < 2) return null
  const sparse = observed < data.length

  return (
    <div className="ml-auto flex w-full max-w-26 items-end leading-none">
      <Sparkline
        data={data}
        labels={dates}
        interactive
        label={sparse ? `${label}（已观察数据）` : label}
        variant="area"
        connectGaps={sparse}
        color="var(--trend-area-line)"
        height={SPARK_HEIGHT}
        strokeWidth={1.4}
        formatValue={formatValue}
      />
    </div>
  )
}

/** 金额保持单行，实际零值使用中性格式，小额保留元单位。 */
export function Amount({ value, signed }: { value: number; signed?: boolean }) {
  if (!Number.isFinite(value)) return <>{EMPTY}</>
  if (value !== 0 && Math.abs(value) < 100) return <>{wan(value)}</>
  const amount = value / 1e4
  return <>{signed ? signedNumber(amount) : num(amount)}&nbsp;万</>
}

/** 整数计数值滚动（基于 @number-flow/react） */
export function Count({ value, unit }: { value: number; unit: string }) {
  return <AnimatedNumber value={value} decimals={0} suffix={`\u00A0${unit}`} />
}
