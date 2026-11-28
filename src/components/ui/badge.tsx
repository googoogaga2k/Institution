import { cva, type VariantProps } from 'class-variance-authority'
import { AlertTriangle, X } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1 rounded-md border font-medium whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/20 bg-primary/10 text-primary',
        secondary: 'border-border bg-muted text-foreground/80',
        outline: 'border-border bg-card text-ink-secondary',
        muted: 'border-transparent bg-muted text-ink-secondary',
        positive: 'border-positive/20 bg-positive/10 text-positive',
        negative: 'border-negative/25 bg-negative/10 text-negative',
        pending: 'border-pending-foreground/20 bg-pending text-pending-foreground',
        destructive: 'border-destructive/25 bg-destructive/10 text-destructive',
        blue: 'border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300',
        green: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        amber: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        orange: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        red: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        purple: 'border-purple-500/20 bg-purple-500/10 text-purple-700 dark:text-purple-300',
        gray: 'border-border bg-muted text-ink-secondary',
      },
      size: {
        sm: 'h-5 px-1.5 text-[11px] leading-none',
        md: 'h-6 px-2 text-xs leading-none',
        lg: 'h-7 px-2.5 text-xs leading-none',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  },
)

export type BadgeColor = NonNullable<VariantProps<typeof badgeVariants>['variant']>

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  label?: React.ReactNode
  color?: BadgeColor
  icon?: React.ReactNode
  onRemove?: () => void
}

export function Badge({
  className,
  variant,
  color,
  size = 'md',
  label,
  icon,
  onRemove,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant: color ?? variant, size }), className)}
      {...props}
    >
      {icon}
      {children ?? label}
      {onRemove && (
        <button
          type="button"
          aria-label="移除"
          onClick={e => {
            e.stopPropagation()
            onRemove()
          }}
          className="-mr-0.5 inline-flex size-3.5 cursor-pointer items-center justify-center rounded-sm opacity-65 transition-opacity hover:opacity-100"
        >
          <X size={11} aria-hidden />
        </button>
      )}
    </span>
  )
}

export const Token = Badge

const dotColors: Record<string, string> = {
  green: 'bg-emerald-500',
  success: 'bg-emerald-500',
  positive: 'bg-positive',
  red: 'bg-rose-500',
  error: 'bg-destructive',
  destructive: 'bg-destructive',
  amber: 'bg-amber-500',
  warning: 'bg-amber-500',
  pending: 'bg-amber-500',
  blue: 'bg-primary',
  primary: 'bg-primary',
  gray: 'bg-foreground/35',
  neutral: 'bg-foreground/35',
  muted: 'bg-foreground/35',
}

export function StatusDot({
  color,
  variant = 'neutral',
  label,
  className,
}: {
  color?: keyof typeof dotColors | string
  variant?: keyof typeof dotColors | string
  label?: string
  pulse?: boolean
  className?: string
}) {
  const dotClass = dotColors[color ?? variant] ?? dotColors.gray
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      className={cn('relative inline-flex size-2 shrink-0 items-center justify-center', className)}
    >
      <span className={cn('relative inline-flex size-2 rounded-full', dotClass)} />
    </span>
  )
}

/** 风险/告警专属徽标：固定携带警示三角图标，明确区隔于「红涨」收益语义 */
export function RiskBadge({
  level = 'high',
  label,
  className,
}: {
  level?: 'high' | 'medium' | 'low'
  label: React.ReactNode
  className?: string
}) {
  const variant = level === 'high' ? 'red' : level === 'medium' ? 'amber' : 'gray'
  return (
    <Badge
      size="sm"
      variant={variant}
      icon={<AlertTriangle size={11} strokeWidth={2.25} aria-hidden />}
      className={className}
      label={label}
    />
  )
}

export { badgeVariants }
