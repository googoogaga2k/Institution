import { useQuery } from '@tanstack/react-query'
import { DataTablePanel } from '@/components/layout/data-page'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { sentimentApi, sentimentKeys } from '@/lib/sentiment-api'

export function SubjectMentions({ company, fundCode }: { company?: string; fundCode?: string }) {
  const scope = fundCode ? 'fund' as const : 'company' as const
  const filters = { scope, company, fundCode, span: 30, limit: 5 }
  const query = useQuery({
    queryKey: sentimentKeys.feed(filters),
    queryFn: ({ signal }) => sentimentApi.feed(filters, signal),
  })
  const events = query.data?.events ?? []
  if (fundCode && events.length === 0 && !query.isError) return null
  return (
    <DataTablePanel title="市场资讯" meta="近 30 天">
      {query.isPending ? <Skeleton className="h-20 w-full" />
        : query.isError ? <PanelFeedback title="市场资讯加载失败" onRetry={() => void query.refetch()} />
          : events.length === 0 ? <DataPlaceholder /> : (
            <ul className="divide-y divide-border px-4 text-xs">
              {events.map(item => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5">
                  <p>{item.title ?? '未提供标题'}</p>
                  <time className="shrink-0 text-muted-foreground">{item.publishTime?.slice(0, 10)}</time>
                </li>
              ))}
            </ul>
          )}
    </DataTablePanel>
  )
}
