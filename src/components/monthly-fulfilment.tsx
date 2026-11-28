import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AlertCircle, CheckCircle2, Download, ExternalLink, FileText } from 'lucide-react'
import { safeLink } from '@/components/delivery-preview'
import { session } from '@/lib/session'
import { pcRequest } from '@/lib/api'

type Event = {
  type: string
  title: string
  versionId: string
  contentId: string
  postId?: string
  day: string
  url?: string
  account?: string
  platform?: string
  exception?: string
}

type Line = {
  orderId: string
  title: string
  deadline: string | null
  contract: { unit: string | null; agreed: number | null; remaining: number | null } | null
  agreed: number | null
  outstanding: number | null
  events: Event[]
}

const base = '/portal/pc/requirements/monthly'

export function currentReportMonth() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }).slice(0, 7)
}

function isPendingCheck(event: Event) {
  if (event.type !== '发布') return false
  return event.exception !== 'normal'
}

function summarizeLines(lines: Line[]) {
  let draftMissing = 0
  let draftDefined = false
  let draftCount = 0
  let publishRemaining = 0
  let publishDefined = false
  let publishCount = 0
  let pendingCheck = 0

  for (const line of lines) {
    const drafts = line.events.filter(e => e.type === '定稿')
    const publishes = line.events.filter(e => e.type === '发布')
    draftCount += drafts.length
    publishCount += publishes.length

    const unit = line.contract?.unit
    const isPublishContract = unit === '发布次' || unit === '次'
    const draftRemaining = line.outstanding ?? (unit === '篇' ? line.contract?.remaining : null)
    if (draftRemaining != null) {
      draftDefined = true
      draftMissing += Math.max(0, draftRemaining)
    }
    if (isPublishContract && line.contract?.remaining != null) {
      publishDefined = true
      publishRemaining += Math.max(0, line.contract.remaining)
    }

    for (const e of publishes) {
      if (isPendingCheck(e)) pendingCheck += 1
    }
  }

  const parts: string[] = []
  if (draftDefined) {
    parts.push(draftMissing > 0 ? `定稿还差 ${draftMissing} 篇` : '已核算的定稿差额为 0 篇')
  } else if (draftCount > 0) {
    parts.push(`已定稿 ${draftCount} 篇`)
  } else {
    parts.push('暂无定稿')
  }

  if (publishDefined) {
    parts.push(publishRemaining > 0 ? `发布还差 ${publishRemaining} 次` : '已核算的发布差额为 0 次')
  }

  if (publishCount > 0) {
    parts.push(pendingCheck > 0 ? `${pendingCheck} 条原帖待核对` : '原帖核对正常')
  }

  const hasIssue = draftMissing > 0 || publishRemaining > 0 || pendingCheck > 0
  return {
    headline: parts.join('，'),
    hasIssue,
    draftMissing,
    publishRemaining,
    pendingCheck,
  }
}

type ManuscriptGroup = {
  key: string
  title: string
  draftDay?: string
  versionId?: string
  posts: Event[]
}

function groupByManuscript(line: Line): ManuscriptGroup[] {
  const groups = new Map<string, ManuscriptGroup>()
  for (const e of line.events) {
    const key = e.contentId
    let group = groups.get(key)
    if (!group) {
      group = { key, title: e.title || line.title, versionId: e.versionId, posts: [] }
      groups.set(key, group)
    }
    if (e.type === '定稿') {
      group.draftDay = e.day
      group.versionId = e.versionId
      group.title = e.title || line.title
    } else if (e.type === '发布') {
      group.posts.push(e)
    }
  }
  return Array.from(groups.values())
}

export function MonthlyFulfilment({ actor, initialMonth }: { actor?: string; initialMonth?: string }) {
  const [period, setPeriod] = useState(() => initialMonth ?? currentReportMonth())
  const [error, setError] = useState('')
  const current = session.get()
  const result = useQuery({
    queryKey: ['monthly-fulfilment', actor, current?.account.customerId, period],
    enabled: !!current && !!period,
    queryFn: ({ signal }) => pcRequest<Line[]>('/' + period, { base, token: current?.token, signal }),
  })

  async function download() {
    setError('')
    try {
      const response = await fetch(base + '/' + period + '/export', { headers: { Authorization: 'Bearer ' + current?.token } })
      if (!response.ok || !response.headers.get('content-type')?.includes('text/csv')) throw new Error('当前账号无法导出这份月报')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = period + '-月度交付报告.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch (e) {
      setError(e instanceof Error ? e.message : '导出失败')
    }
  }

  const lines = result.data ?? []
  const summary = lines.length > 0 ? summarizeLines(lines) : null

  return (
    <section aria-label="当期月度交付报告" className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">月度交付报告</h2>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>报告月份</span>
            <input
              type="month"
              className="h-8 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground"
              value={period}
              onChange={e => setPeriod(e.target.value)}
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          {current?.account.export && period && (
            <button
              type="button"
              onClick={download}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-primary hover:bg-accent"
            >
              <Download size={13} />
              导出明细
            </button>
          )}
        </div>
      </header>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result.isFetching && <p role="status" className="text-sm text-muted-foreground">正在读取履约明细…</p>}
      {result.error && (
        <p role="alert" className="text-sm text-destructive">
          月报加载失败 <button type="button" className="underline" onClick={() => void result.refetch()}>重试</button>
        </p>
      )}
      {result.data?.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          本月没有到期委托或交付记录
        </div>
      )}

      {summary && (
        <div
          role="status"
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-base font-semibold ${
            summary.hasIssue
              ? 'border-pending-foreground/25 bg-pending text-pending-foreground'
              : 'border-negative/25 bg-negative/10 text-negative'
          }`}
        >
          {summary.hasIssue ? <AlertCircle size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
          <span>{summary.headline}</span>
        </div>
      )}

      {lines.map(row => {
        const groups = groupByManuscript(row)
        const draftCount = row.events.filter(e => e.type === '定稿').length
        const publishCount = row.events.filter(e => e.type === '发布').length

        return (
          <section key={row.orderId} className="overflow-hidden rounded-xl border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-muted/35 px-4 py-2.5">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-foreground">{row.title}</h3>
                <p className="text-xs text-muted-foreground">
                  定稿 {draftCount} 篇 · 已发布 {publishCount} 次
                  {row.contract?.agreed != null && ` · 约定${row.contract.unit === '发布次' ? '发布' : ''} ${row.contract.agreed} ${row.contract.unit === '发布次' ? '次' : row.contract.unit || ''}`}
                  {row.contract?.remaining != null && row.contract.remaining > 0 && ` · 还差 ${row.contract.remaining} ${row.contract.unit === '发布次' ? '次' : row.contract.unit || ''}`}
                </p>
              </div>
              <Link to="/account" search={{ id: row.orderId }} className="text-xs font-medium text-primary hover:underline">
                查看委托与凭证
              </Link>
            </header>

            <div className="divide-y divide-border/70">
              {groups.map(group => (
                <div key={group.key} className="p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <FileText size={14} className="text-primary" />
                      <span>{group.title}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {group.draftDay ? `定稿于 ${group.draftDay}` : '定稿日期待补'} · 共 {group.posts.length} 条发布记录
                    </span>
                  </div>

                  {group.posts.length === 0 ? (
                    <p className="rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                      稿件已定稿，暂未登记发布记录
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-lg border border-border/70">
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-accent/50 text-muted-foreground">
                            <th scope="col" className="px-3 py-2 text-left font-medium">发布账号</th>
                            <th scope="col" className="px-3 py-2 text-left font-medium">渠道</th>
                            <th scope="col" className="px-3 py-2 text-left font-medium">时间</th>
                            <th scope="col" className="px-3 py-2 text-left font-medium">状态</th>
                            <th scope="col" className="px-3 py-2 text-right font-medium">凭证</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {group.posts.map(e => {
                            const url = safeLink(e.url ?? null)
                            const pendingCheck = isPendingCheck(e)
                            const statusText = e.exception && e.exception !== 'normal'
                              ? (e.exception.includes('核对') ? e.exception : `原帖待核对（${e.exception}）`)
                              : (e.exception === 'normal' ? '巡检正常' : '待核对')
                            return (
                              <tr key={e.postId || `${group.key}-${e.account}-${e.day}`} className="hover:bg-muted/20">
                                <td className="px-3 py-2 font-medium text-foreground">
                                  {e.account || (e.postId ? `发布记录 ${e.postId}` : '未命名账号')}
                                </td>
                                <td className="px-3 py-2 text-muted-foreground">{e.platform || '—'}</td>
                                <td className="figure px-3 py-2 text-muted-foreground">{e.day || '—'}</td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
                                      pendingCheck
                                        ? 'bg-pending text-pending-foreground'
                                        : 'bg-negative/12 text-negative'
                                    }`}
                                  >
                                    {statusText}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {url ? (
                                    <a
                                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                      href={url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      查看原帖
                                      <ExternalLink size={12} />
                                    </a>
                                  ) : (
                                    <Link
                                      className="font-medium text-primary hover:underline"
                                      to="/account"
                                      search={{ id: row.orderId, version: e.versionId }}
                                      hash={e.postId ? 'post-' + e.postId : undefined}
                                    >
                                      查看发布凭证
                                    </Link>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </section>
  )
}
