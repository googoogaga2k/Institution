import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, ClipboardList } from 'lucide-react'
import { CommissionQueueList } from '@/components/commission-queue'
import { PanelFeedback } from '@/components/data-state'
import { currentReportMonth } from '@/components/monthly-fulfilment'
import { Skeleton } from '@/components/page-skeleton'
import { Segmented } from '@/components/segmented'
import { commissionQueues, monthlyOrders, monthlyStages, queueNames, type QueueName } from '@/lib/commission-queue'
import { requirementApi } from '@/lib/requirement-api'

const queueOrder: QueueName[] = ['confirm', 'released', 'due']

export function OverviewWorkbench({ actor }: { actor?: string }) {
  const [selection, select] = useState<QueueName>()
  const workspace = useQuery({
    queryKey: ['requirements', 'workspace', actor],
    queryFn: ({ signal }) => requirementApi.workspace(signal),
    enabled: !!actor,
  })
  const orders = workspace.data ?? []
  const queues = commissionQueues(orders)
  const active = selection ?? (queues.confirm.length ? 'confirm' : queues.due.length ? 'due' : queues.released.length ? 'released' : 'confirm')
  const rows = queues[active]
  const stages = monthlyStages.map(stage => ({ ...stage, count: monthlyOrders(orders, stage.key).length }))
  return (
    <article className="overview-panel p-4 sm:p-5">
      <header className="overview-panel-heading">
        <h2><ClipboardList aria-hidden />我的委托</h2>
        <div className="flex items-center gap-3 text-xs text-ink-secondary">
          <Link to="/account" search={{ view: 'orders', reportMonth: currentReportMonth() }}>月度报告</Link>
          <Link to="/account" search={{ view: 'orders' }} className="inline-flex items-center">全部委托<ChevronRight size={13} /></Link>
        </div>
      </header>
      {workspace.isPending ? <Skeleton className="mt-4 h-32" /> : workspace.isError ? (
        <PanelFeedback title="委托加载失败" onRetry={() => void workspace.refetch()} />
      ) : (
        <>
          <Segmented label="委托队列" className="overview-queue-switch mt-3 w-full" value={active} onChange={select}
            options={queueOrder.map(key => ({ value: key, label: queueNames[key] + '  ' + queues[key].length }))} />
          <section aria-label={queueNames[active]} className="mt-1">
            <CommissionQueueList kind={active} rows={rows.slice(0, 3)} />
            {rows.length > 3 && <Link to="/account" search={{ view: 'orders', attention: active }} className="block text-right text-xs text-primary">查看全部 {rows.length} 项</Link>}
          </section>
          <section className="overview-production" aria-label="内容生产进度">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold">内容生产进度</h3>
              <span className="text-xs text-ink-tertiary">本月到期委托分布</span>
            </div>
            <div aria-hidden className="overview-stage-bar">{stages.map(stage => (
              <i key={stage.key} style={{ flexGrow: stage.count }} />
            ))}</div>
            <nav aria-label="按本月委托阶段查看" className="flex flex-wrap gap-x-5 gap-y-1">
              {stages.map(stage => <Link key={stage.key} to="/account" search={{ view: 'orders', attention: stage.key }}
                className="text-xs text-ink-secondary hover:text-primary">{stage.label} <strong className="tabular text-foreground">{stage.count}</strong></Link>)}
            </nav>
          </section>
        </>
      )}
    </article>
  )
}
