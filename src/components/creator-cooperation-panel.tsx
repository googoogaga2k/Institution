import { ExternalLink, FileCheck2 } from 'lucide-react'
import { OperatingMatrix, panelClass, type MatrixRow } from '@/components/compare-workspace'
import { DataPlaceholder } from '@/components/data-state'
import type { CreatorCooperationSummary } from '@/lib/content-api'
import { num } from '@/lib/format'

type Column = { key: string; title: string }

export function CreatorCooperationPanel({
  columns,
  cooperationById,
}: {
  columns: Column[]
  cooperationById: Map<string, CreatorCooperationSummary | null | undefined>
}) {
  const hasAnyWorks = columns.some(col => (cooperationById.get(col.key)?.publishedCount ?? 0) > 0)

  const rows: MatrixRow[] = [
    {
      label: '实际发布',
      hint: '在本公司最近 500 次发布中，符合当前授权范围的记录',
      cells: columns.map(col => {
        const coop = cooperationById.get(col.key)
        return coop ? `${coop.publishedCount} 次` : '未取得'
      }),
    },
    {
      label: '凭证回收',
      hint: '已登记链接或截图的发布次数',
      cells: columns.map(col => {
        const coop = cooperationById.get(col.key)
        if (!coop) return '未取得'
        return `${coop.proofCount} / ${coop.publishedCount} 次`
      }),
    },
  ]

  return (
    <section aria-label="合作发布记录" className={panelClass}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 size={16} className="text-primary" />
          <h2 className="panel-title-art">合作发布与凭证</h2>
        </div>
      </header>

      <OperatingMatrix label="合作后作品与凭证回收" columns={columns} rows={rows} />

      {hasAnyWorks && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {columns.map(col => {
            const works = cooperationById.get(col.key)?.recentWorks ?? []
            return (
              <article key={col.key} className="min-w-0 overflow-hidden rounded-xl border border-border/70">
                <h3 className="card-title-art bg-accent/50 px-3.5 py-2 text-xs font-semibold">
                  {col.title} · 已核对作品与凭证
                </h3>
                {works.length ? (
                  <ul className="divide-y divide-border/60 text-xs">
                    {works.map(work => (
                      <li key={work.postId} className="flex items-start justify-between gap-2 px-3.5 py-2.5">
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-medium text-foreground">{work.title}</p>
                          <p className="text-muted-foreground">
                            {work.publishedAt || '发布日期待补'} · 7 日阅读 {work.reads == null ? '未回收' : num(work.reads, 0)} · 已披露互动 {work.interactions == null ? '未回收' : num(work.interactions, 0)}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[11px] ${work.hasProof ? 'bg-negative/12 text-negative' : 'bg-muted text-foreground/72'}`}>
                            {work.hasProof ? '有凭证' : '待补凭证'}
                          </span>
                          {work.publishUrl && (
                            <a
                              href={work.publishUrl}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`查看作品 ${work.title}`}
                              className="text-primary hover:opacity-80"
                            >
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <DataPlaceholder size="compact" title="暂无本公司历史合作发布记录" />
                )}
              </article>
            )
          })}
        </div>
      )}

    </section>
  )
}
