import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { overlaySize } from '@/components/layout/overlay-size'
import { Dialog, DialogHeader } from '@/components/ui/dialog'

export type OverviewNotice = {
  id: string
  title: string
  category: string
  date?: string
  detail: string
  action: ReactNode
}
export const noticeLink =
  'inline-flex min-h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90'

export function OverviewNotices({
  notices,
  actor,
  feedback,
  moreLink,
}: {
  notices: OverviewNotice[]
  actor?: string
  feedback?: ReactNode
  moreLink?: ReactNode
}) {
  const key = 'lktc.overview.read.' + actor
  const [read, setRead] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) || '[]')
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
    } catch {
      return []
    }
  })
  const [selected, open] = useState<OverviewNotice>()
  const unread = notices.filter(n => !read.includes(n.id))
  function mark(ids: string[]) {
    const next = Array.from(new Set([...read, ...ids]))
    setRead(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* 当前会话仍可标记已读。 */
    }
  }
  return (
    <aside
      aria-label="渠道动态与通知"
      className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-colors hover:border-foreground/20"
    >
      <header className="flex min-h-12 items-center gap-2 border-b border-border px-4 py-2.5">
        <h2 className="panel-title-art">关注产品 · 渠道动态</h2>
        <small
          aria-live="polite"
          className={`tabular inline-flex min-h-5 items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${
            unread.length
              ? 'border-pending-foreground/25 bg-pending text-pending-foreground'
              : 'border-border bg-muted text-ink-tertiary'
          }`}
        >
          {unread.length ? `${unread.length} 条未读` : '全部已读'}
        </small>
        <div className="ml-auto flex items-center gap-3">
          {!!unread.length && (
            <button
              type="button"
              onClick={() => mark(unread.map(n => n.id))}
              className="cursor-pointer rounded text-xs text-ink-tertiary transition-colors hover:text-primary hover:underline"
            >
              全部已读
            </button>
          )}
          {moreLink}
        </div>
      </header>
      <section tabIndex={0} aria-label="滚动查看通知" className="h-80 overflow-y-auto overscroll-contain px-4 xl:h-[20.5rem]">
        {feedback}
        {!notices.length && !feedback && <p className="py-4 text-xs text-ink-tertiary">暂无新通知</p>}
        <ul className="divide-y divide-border">
          {notices.map(n => (
            <li key={n.id}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  open(n)
                  mark([n.id])
                }}
                className="group flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-3 text-left transition-colors hover:bg-muted"
              >
                <i aria-hidden className={'mt-2 size-1.5 shrink-0 rounded-full ' + (read.includes(n.id) ? 'bg-transparent' : 'bg-primary')} />
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm font-medium text-foreground group-hover:text-primary">
                    {!read.includes(n.id) && <span className="sr-only">未读，</span>}
                    {n.title}
                  </strong>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-tertiary">
                    <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground/72">
                      {n.category}
                    </span>
                    {n.date && <span className="tabular">{n.date}</span>}
                  </span>
                </span>
                <ChevronRight
                  size={15}
                  aria-hidden
                  className="mt-1 text-ink-tertiary transition-[color,translate] group-hover:text-primary motion-safe:group-hover:translate-x-0.5"
                />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {selected && (
        <Dialog isOpen label="通知详情" width={overlaySize.dialog.compact} onOpenChange={v => { if (!v) open(undefined) }}>
          <DialogHeader
            title={selected.title}
            subtitle={[selected.category, selected.date].filter(Boolean).join(' · ')}
            onOpenChange={v => { if (!v) open(undefined) }}
          />
          <div className="p-5">
            <p className="mb-5 whitespace-pre-line text-sm leading-7 text-foreground/80">{selected.detail}</p>
            {selected.action}
          </div>
        </Dialog>
      )}
    </aside>
  )
}
