import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { currentReportMonth } from '@/components/monthly-fulfilment'
import { queueNames, type QueueName, type QueueEntry } from '@/lib/commission-queue'

const COUNT_TONES: Record<QueueName, string> = {
  confirm: 'bg-pending text-pending-foreground border-pending-foreground/20',
  due: 'bg-destructive/12 text-destructive border-destructive/20',
  released: 'bg-muted text-foreground/80 border-border',
}

export function CommissionQueue({ kind, rows }: { kind: QueueName; rows: QueueEntry[] }) {
  const countTone = rows.length ? COUNT_TONES[kind] : 'bg-muted text-ink-tertiary border-border'

  return (
    <section
      aria-label={queueNames[kind]}
      className="min-w-0 space-y-2.5 rounded-lg border border-border bg-card p-4 transition-colors hover:border-foreground/20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {queueNames[kind]}
          <span className={`inline-flex min-h-5 min-w-5 items-center justify-center rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular ${countTone}`}>
            {rows.length}
          </span>
        </h3>
        {kind === 'released' && (
          <Link to="/account" search={{ view: 'orders', reportMonth: currentReportMonth() }} className="inline-flex items-center gap-0.5 text-xs text-ink-tertiary transition-colors hover:text-primary">
            月度报告 <ChevronRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
      <CommissionQueueList kind={kind} rows={rows} />
    </section>
  )
}

export function CommissionQueueList({ kind, rows }: { kind: QueueName; rows: QueueEntry[] }) {
  const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' })
  return (
    <>
      {!rows.length && (
        <p className="py-1 text-xs text-ink-tertiary">
          {kind === 'confirm' ? '当前没有需要你确认的稿件' : kind === 'due' ? '暂无临期委托' : '暂无带交付时间的成果'}
        </p>
      )}
      {rows.length > 0 && (
        <ul className="divide-y divide-border">
          {rows.map(row => (
            <li key={row.id + '-' + (row.version || '')}>
              <Link
                to="/account"
                search={{ id: row.id, version: row.version }}
                className="group flex items-center justify-between gap-2 rounded-md px-1.5 py-2 text-sm transition-colors hover:bg-muted hover:text-primary"
              >
                <div className="min-w-0 flex-1">
                  <strong className="block truncate font-medium text-foreground group-hover:text-primary">{row.title}</strong>
                  <small className="mt-0.5 block text-xs tabular text-ink-tertiary">
                    {[row.context, row.date && (kind === 'released' ? dateFormat.format(new Date(row.date)) : row.date)].filter(Boolean).join(' · ')}
                  </small>
                </div>
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary transition-[color,translate] group-hover:text-primary motion-safe:group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
