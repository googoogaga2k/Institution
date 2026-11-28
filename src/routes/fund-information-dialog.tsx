import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, ChevronRight, FileText, X } from 'lucide-react'
import { DataPlaceholder } from '@/components/data-state'
import { sourceLink } from '@/lib/fund-research'
import type { DossierCharts } from '@/lib/product-api'
import { DetailTable } from './fund-detail-ui'

export function FundInformationDialog({ title, context, children, close }: {
  title: string; context: string; children: ReactNode; close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  return <dialog ref={ref} aria-labelledby={heading} onClose={close}
    className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-auto overscroll-contain rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/45">
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-popover px-4 py-3 sm:px-6 sm:py-4">
      <hgroup><p className="text-xs text-(--ink-secondary)">{context}</p><h1 id={heading} className="mt-1 text-xl font-semibold tracking-tight">{title}</h1></hgroup>
      <form method="dialog"><button type="submit" autoFocus aria-label={'关闭' + title} className="grid size-11 place-items-center rounded-lg text-(--ink-secondary) hover:bg-foreground/5 hover:text-foreground"><X size={19}/></button></form>
    </header>
    <section className="min-w-0 p-4 sm:p-6">{children}</section>
  </dialog>
}

export function FundNoticeReader({ notices }: { notices: DossierCharts['notices'] }) {
  const [selected, select] = useState<number | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLElement>(null)
  const invoker = useRef<HTMLButtonElement | null>(null)
  const item = selected == null ? undefined : notices[selected]
  useEffect(() => {
    if (item) back.current?.focus({ preventScroll: true })
    else if (invoker.current) invoker.current.focus({ preventScroll: true })
  }, [item])
  if (!notices.length) return <DataPlaceholder size="compact" title="暂无基金公告"/>
  const url = item && sourceLink(item.url, item.fallbackUrl)
  const isDocument = url && /^https?:/i.test(url) && /\.pdf$/i.test(new URL(url).pathname)
  const app = item && [item.url, item.fallbackUrl].find(v => v && /^(alipays|afwealth):\/\/platformapi\//i.test(v))
  return <>
    <section ref={list} hidden={!!item}>
      <p className="mb-3 text-sm text-(--ink-secondary)">{notices.length} 条披露</p>
      <DetailTable title="基金公告" columns={['公告标题', '披露日期']} pageSize={10} rows={notices.map((n,i) => ({
        key: String(i), cells: [<button type="button" className="flex w-full items-start gap-2 py-1 text-left leading-relaxed hover:text-primary"
          onClick={e => { invoker.current = e.currentTarget; select(i); list.current?.closest('dialog')?.scrollTo(0,0) }}>
          <FileText aria-hidden size={16} className="mt-1 hidden shrink-0 text-primary sm:block"/>{n.title}<ChevronRight aria-hidden size={13} className="mt-1.5 ml-auto shrink-0 text-ink-tertiary"/>
        </button>, <time className="whitespace-nowrap text-xs text-(--ink-secondary)">{n.date || '未披露'}</time>],
      }))}/>
    </section>
    {item && <article>
      <button ref={back} type="button" onClick={() => select(null)} className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm text-primary"><ArrowLeft size={15}/>公告目录</button>
      <h2 className="max-w-prose text-xl font-semibold leading-snug sm:text-2xl">{item.title}</h2>
      <p className="mt-2 text-sm text-(--ink-secondary)">{[item.date, item.category].filter(Boolean).join(' · ')}</p>
      {isDocument && <object type="application/pdf" aria-label={item.title + '正文'} data={url} className="mt-4 h-[48dvh] min-h-48 w-full rounded-lg bg-card"><p className="p-3 text-sm">可通过下方链接阅读原文。</p></object>}
      <footer className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {url ? <a className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" href={url} target="_blank" rel="noopener noreferrer">阅读公告原文<ArrowUpRight size={15}/></a>
          : <p className="text-sm text-(--ink-secondary)">本条公告未披露原文链接</p>}
        {app && app !== url && <a href={app} className="inline-flex min-h-11 items-center text-sm text-primary">在客户端查看</a>}
      </footer>
    </article>}
  </>
}
