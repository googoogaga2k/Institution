import type { ReactNode } from 'react'
import { StatusDot } from '@/components/ui/badge'
import { EMPTY } from '@/lib/format'

export type StatusKind = 'demo' | 'missing' | 'pending'

const STYLE: Record<StatusKind, { label: string; className: string; variant: 'neutral' | 'warning' }> = {
  demo: { label: '示例', className: 'text-xs text-ink-tertiary', variant: 'neutral' },
  missing: { label: EMPTY, className: 'text-xs text-ink-tertiary', variant: 'neutral' },
  pending: {
    label: '待确认',
    className:
      'inline-flex min-h-[1.125rem] items-center gap-1 rounded bg-pending px-1.5 py-0.5 text-xs leading-tight whitespace-nowrap text-pending-foreground',
    variant: 'warning',
  },
}

export function StatusTag({ kind, children, className = '' }: { kind: StatusKind; children?: ReactNode; className?: string }) {
  const style = STYLE[kind]
  const text = children ?? style.label
  return (
    <span className={`${style.className} inline-flex items-center gap-1 ${className}`.trim()}>
      {kind !== 'missing' && <StatusDot variant={style.variant} />}
      {text}
    </span>
  )
}
