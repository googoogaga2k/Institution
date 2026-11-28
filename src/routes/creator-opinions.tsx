import { useQuery } from '@tanstack/react-query'
import { CreatorPosts } from '@/components/creator-posts'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { creatorApi, creatorKeys } from '@/lib/creator-api'

export function CreatorOpinions({ id, span, onlyCompany, isCompanyFund }: {
  id: string; span: number; onlyCompany: boolean; isCompanyFund: (code: string | null) => boolean
}) {
  const filter = { span, type: 'posts' }
  const feed = useQuery({ queryKey: creatorKeys.feed(id, filter), queryFn: ({ signal }) => creatorApi.feed(id, filter, signal) })
  const posts = (feed.data?.posts ?? [])
    .filter(post => !onlyCompany || post.fundCodes.some(isCompanyFund))
    .sort((a, b) => (b.publishedAt ?? b.observedAt ?? '').localeCompare(a.publishedAt ?? a.observedAt ?? ''))

  return <section id="creator-posts" className="mx-auto grid w-full max-w-[56rem] gap-3" aria-labelledby="creator-posts-title">
    <header className="flex flex-wrap items-center justify-between gap-2 px-1">
      <h2 id="creator-posts-title" className="panel-title-art">近期观点</h2>
      <span className="figure text-xs text-ink-secondary">近{span}天{feed.isSuccess && ` · ${posts.length} 篇`}</span>
    </header>
    {feed.isPending ? <Skeleton className="h-44 w-full rounded-xl" /> : feed.isError ? (
      <PanelFeedback title="观点加载失败" onRetry={() => void feed.refetch()} />
    ) : posts.length ? <CreatorPosts posts={posts} layout="feed" /> : (
      <div className="rounded-xl border border-border bg-card p-4">
        <DataPlaceholder size="compact" title={onlyCompany ? '近' + span + '天暂无关联本公司基金的采集帖子' : '近' + span + '天暂无已采集帖子'} />
      </div>
    )}
  </section>
}
