import type { ReactNode } from 'react'
import { Activity, Building2, ChevronRight, Package, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DeltaTone, Tone } from '@/data/sentiment-dashboard'

const ENTRY_ICON: Record<string, typeof Building2> = {
  brand: Building2,
  product: Package,
  sector: Activity,
  creator: Users,
}

/** 卡片：原型 .card —— 纯白单层 + 1px 边框 + 14px 圆角 */
export function SectionCard({
  title,
  meta,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn('flex min-w-0 flex-col overflow-hidden rounded-[14px] border border-border bg-card shadow-sm', className)}>
      {title && (
        <header className="flex items-center gap-2.5 px-4 pt-3.5">
          <h2 className="text-[13.5px] font-bold tracking-tight text-foreground">{title}</h2>
          {meta && <span className="text-[11px] font-normal text-ink-tertiary">{meta}</span>}
          {actions && <div className="ml-auto flex items-center gap-1.5">{actions}</div>}
        </header>
      )}
      <div className={cn('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  )
}

/** 环比 / 差值标签：原型 .kpi-delta */
export function Delta({ value, tone = 'flat' }: { value: string; tone?: DeltaTone }) {
  return (
    <span
      className={cn(
        'ml-auto rounded px-1.5 py-px text-[10.5px] font-bold tabular-nums',
        tone === 'up' && 'bg-destructive/10 text-destructive',
        tone === 'down' && 'bg-sentiment-positive/10 text-sentiment-positive-ink',
        tone === 'flat' && 'bg-muted text-ink-tertiary',
      )}
    >
      {value}
    </span>
  )
}

/** KPI 卡：原型 .kpi */
export function KpiCard({
  label,
  value,
  unit,
  delta,
  deltaTone,
  foot,
  footChips,
  danger,
  alarm,
}: {
  label: string
  value: string
  unit?: string
  delta?: string
  deltaTone?: DeltaTone
  foot: string
  footChips?: { label: string; tone: 'neg' | 'warn' | 'pos' | 'brand' | 'plain' }[]
  danger?: boolean
  alarm?: boolean
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[14px] border bg-card px-3.5 pt-3 pb-3 shadow-sm',
        danger ? 'border-destructive/20 bg-linear-to-br from-destructive/4 to-card' : 'border-border',
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5">
        {alarm && <i className="size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden />}
        <span className="text-[11.5px] font-medium text-ink-secondary">{label}</span>
        {delta && <Delta value={delta} tone={deltaTone} />}
      </div>
      <div className="mb-1 flex items-baseline gap-1">
        <b className={cn('text-[25px] leading-tight font-bold tracking-[-0.8px] tabular-nums', danger && 'text-destructive')}>{value}</b>
        {unit && <span className="text-[11.5px] font-medium text-ink-tertiary">{unit}</span>}
      </div>
      <div className="flex min-h-4 flex-wrap items-center gap-1 text-[10.5px] text-ink-tertiary">
        {footChips ? footChips.map(chip => <Chip key={chip.label} label={chip.label} tone={chip.tone} />) : foot}
      </div>
    </div>
  )
}

/** 小标签：原型 .chip / .tag */
export function Chip({ label, tone = 'plain' }: { label: ReactNode; tone?: 'neg' | 'warn' | 'pos' | 'brand' | 'plain' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap',
        tone === 'neg' && 'bg-destructive/10 text-destructive',
        tone === 'warn' && 'bg-pending text-pending-foreground',
        tone === 'pos' && 'bg-sentiment-positive/10 text-sentiment-positive-ink',
        tone === 'brand' && 'bg-primary/10 text-primary',
        tone === 'plain' && 'bg-muted text-ink-secondary',
      )}
    >
      {label}
    </span>
  )
}

const TONE_COLOR: Record<Tone, string> = {
  positive: 'var(--sentiment-positive)',
  neutral: 'var(--sentiment-neutral)',
  negative: 'var(--sentiment-negative)',
}

/** 三段情绪条：原型 .sbar / .e-bar */
export function SentimentBar({
  positive,
  neutral,
  negative,
  className,
}: {
  positive: number
  neutral: number
  negative: number
  className?: string
}) {
  return (
    <div className={cn('flex h-1 overflow-hidden rounded-sm bg-muted', className)} aria-hidden>
      <i style={{ width: `${positive}%`, background: TONE_COLOR.positive }} />
      <i style={{ width: `${neutral}%`, background: TONE_COLOR.neutral }} />
      <i style={{ width: `${negative}%`, background: TONE_COLOR.negative }} />
    </div>
  )
}

/** 赛道热度条：原型 .heat */
export function HeatBar({ heat, long, short, level }: { heat: number; long: number; short: number; level: 'hot' | 'normal' | 'cold' }) {
  const gradient = level === 'hot'
    ? 'linear-gradient(90deg,#FFC7A8,#E85C3C)'
    : level === 'cold'
      ? 'linear-gradient(90deg,#CFE3F7,#7FA8D8)'
      : 'linear-gradient(90deg,#FFD8A8,#F08C00)'
  return (
    <span className="relative h-[22px] flex-1 overflow-hidden rounded-[5px] bg-muted" aria-hidden>
      <i className="absolute inset-y-0 left-0 rounded-[5px] opacity-85" style={{ width: `${heat}%`, background: gradient }} />
      <em
        className={cn(
          'absolute top-1/2 left-2 -translate-y-1/2 text-[10.5px] font-bold not-italic tracking-[0.2px]',
          level === 'hot' ? 'text-[#8C2A12]' : level === 'cold' ? 'text-[#2F5C8A]' : 'text-[#7A3E00]',
        )}
      >
        看多 {long}% · 看空 {short}%
      </em>
    </span>
  )
}

/** 空态 / 加载占位统一用项目既有组件，这里只做视图内的小结构复用 */
export function ListRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover', className)}>{children}</div>
}

/** 模块入口卡：原型 .entry */
export function EntryCardShell({
  entry,
  onOpen,
}: {
  entry: {
    key: string
    name: string
    tag: string
    desc: string
    value: string
    unit: string
    sub: string
    bars: { width: number; color: string }[]
    foot: string
    footTone?: 'neg' | 'warn'
    tone: 'brand' | 'teal' | 'warn' | 'violet'
  }
  onOpen: () => void
}) {
  const toneClass = {
    brand: 'bg-primary/10 text-primary',
    teal: 'bg-teal-500/10 text-teal-600',
    warn: 'bg-pending text-pending-foreground',
    violet: 'bg-violet-500/10 text-violet-600',
  }[entry.tone]
  const Icon = ENTRY_ICON[entry.key] ?? Building2

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col overflow-hidden rounded-[14px] border border-border bg-card px-3.5 pt-3.5 pb-3 text-left shadow-sm transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:border-foreground/10 hover:shadow-md"
    >
      <span className="pointer-events-none absolute -top-7 -right-7 size-24 rounded-full bg-primary/[0.055] blur-xl" aria-hidden />
      <span className="mb-2.5 flex items-center gap-2.5">
        <span className={cn('flex size-[30px] shrink-0 items-center justify-center rounded-[9px]', toneClass)} aria-hidden>
          <Icon size={16} />
        </span>
        <span className="text-[13.5px] font-bold tracking-[-0.1px]">{entry.name}</span>
        <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-tertiary">{entry.tag}</span>
      </span>
      <span className="mb-2.5 -mt-1 text-[11px] leading-relaxed text-ink-tertiary">{entry.desc}</span>
      <span className="mb-2 flex items-baseline gap-2.5">
        <b className="text-[23px] leading-none font-bold tracking-[-0.7px] tabular-nums">{entry.value}</b>
        <span className="text-[11px] leading-snug text-ink-tertiary">
          {entry.unit}
          <em className="block text-[10.5px] not-italic">{entry.sub}</em>
        </span>
      </span>
      <span className="mb-2 flex h-1 overflow-hidden rounded-sm bg-muted" aria-hidden>
        {entry.bars.map((bar, index) => <i key={index} style={{ width: `${bar.width}%`, background: bar.color }} />)}
      </span>
      <span className="mt-auto flex items-center gap-1.5 text-[10.5px] text-ink-tertiary">
        <span className={cn(entry.footTone === 'neg' && 'font-semibold text-destructive', entry.footTone === 'warn' && 'font-semibold text-pending-foreground')}>
          {entry.foot}
        </span>
        <span className="ml-auto flex items-center gap-0.5 font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
          进入
          <ChevronRight size={11} aria-hidden />
        </span>
      </span>
    </button>
  )
}

/** 图表实现放在公共图表目录，业务组件从这里引用，保持既有 import 不变。 */
export { SentimentDonut as Donut, SentimentDualLine as DualLineChart, SentimentTrendChart as TrendChart } from '@/components/charts'
