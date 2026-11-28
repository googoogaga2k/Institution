import { Link } from '@tanstack/react-router'
import { RotateCw, Unplug } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

export function DataPlaceholder({
  title = '暂无数据',
  size = 'panel',
  actions,
}: {
  title?: string
  size?: 'panel' | 'compact' | 'inline'
  actions?: ReactNode
}) {
  const layout =
    size === 'inline'
      ? 'min-h-8 gap-2'
      : size === 'compact'
        ? 'min-h-20 flex-col gap-0.5'
        : 'min-h-36 flex-1 flex-col gap-2 py-4'
  const artwork = size === 'inline' ? 'w-9' : size === 'compact' ? 'w-18' : 'w-24'
  return (
    <section role="status" className={'flex items-center justify-center text-center ' + layout}>
      <img
        src={import.meta.env.BASE_URL + 'empty-collection.svg'}
        alt=""
        width={120}
        height={80}
        className={'h-auto shrink-0 ' + artwork}
      />
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      {actions}
    </section>
  )
}

export function PanelFeedback({
  title,
  action,
  onRetry,
}: {
  title: string
  action?: { to: string; label: string }
  onRetry?: () => void
}) {
  return (
    <div role="alert">
      <EmptyState
        size="compact"
        headingLevel={3}
        title={title}
        icon={<Unplug aria-hidden />}
        actions={
          onRetry || action ? (
            <div className="flex items-center justify-center gap-2">
              {onRetry && (
                <Button icon={<RotateCw size={13} aria-hidden />} label="重试" onClick={onRetry} variant="secondary" size="sm" />
              )}
              {action && (
                <Button asChild variant="ghost" size="sm">
                  <Link to={action.to}>{action.label}</Link>
                </Button>
              )}
            </div>
          ) : undefined
        }
      />
    </div>
  )
}
