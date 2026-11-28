import { PageHeading } from '@/components/layout/data-page'
import { OverviewOperations } from './overview-operations'
import { useSyncExternalStore } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Plus } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/page-skeleton'
import { PageContent } from '@/components/layout/app-shell'
import { OverviewNotices, noticeLink, type OverviewNotice } from '@/components/overview-notices'
import { session } from '@/lib/session'
import { platformLabel } from '@/components/platform-icon'
import { channelQueries } from '@/lib/channel-api'

import './overview.css'

export function Overview() {
  const dynamics = useQuery(channelQueries.dynamics({ span: 7, scope: 'all', limit: 6 }))
  const events = dynamics.data?.events ?? []
  const feed = dynamics.data
  const noBaseline = !!feed?.boardCoverage.length && feed.boardCoverage.every(row => !row.previousDate && !!row.statDate && row.statDate >= feed.fromDate)

  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const notices: OverviewNotice[] = events.map(item => ({
    id: item.id,
    title: `${item.fundName || item.fundCode || '关注基金'} · ${item.changeSummary}`,
    category: item.kind === 'shelf' ? '页面位置变化' : '榜单变化',
    date: item.statDate,
    detail: [
      item.isUs ? '本公司基金' : item.owner || '关注的基金公司',
      `${dynamics.data?.channels[item.channel] ?? platformLabel(item.channel)} › ${item.location}`,
      item.previousDate ? `对比日期 ${item.previousDate}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    action: (
      <Link
        to="/channels"
        search={{
          view: 'dynamics',
          event: item.id,
          channel: item.channel,
          fund: item.fundCode ?? undefined,
        }}
        className={noticeLink}
      >
        查看当时记录
      </Link>
    ),
  }))

  const operationsSection = (
    <OverviewOperations
      actor={account?.id}
      notifications={
        <OverviewNotices
          key={account?.id}
          actor={account?.id}
          notices={notices}
          moreLink={
            <Link to="/channels" search={{ view: 'dynamics' }} className="inline-flex items-center gap-0.5 text-xs text-ink-tertiary transition-colors hover:text-primary">
              更多 <ChevronRight size={13} aria-hidden="true" />
            </Link>
          }
          feedback={
            dynamics.isError ? (
              <button className="py-2 text-xs text-foreground/72 underline hover:text-primary" onClick={() => void dynamics.refetch()}>
                渠道动态加载失败，重试
              </button>
            ) : dynamics.isPending ? (
              <Skeleton className="h-8" />
            ) : feed?.note ? (
              <p className="py-2 text-xs text-foreground/72">{feed.note}</p>
            ) : noBaseline ? (
              <p className="py-2 text-xs text-ink-tertiary">已有本期记录，尚无可比较的上期记录</p>
            ) : null
          }
        />
      }
    />
  )

  return (
    <PageContent nav="/overview">
      <div className="overview-page flex flex-col gap-4 pb-8">
        <PageHeading
          className="overview-heading"
          title="经营概览"
          meta="待确认委托、经营转化监控与近 7 日渠道动态"
          actions={
            <Link
              to="/content-services"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus size={15} aria-hidden /> 发起内容委托
            </Link>
          }
        />
        <section className="flex flex-col gap-4" aria-label="经营监控">
          {operationsSection}
        </section>
      </div>
    </PageContent>
  )
}
