import { useQuery } from '@tanstack/react-query'
import { contentApi } from '@/lib/content-api'
import { PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { EMPTY, num } from '@/lib/format'

export function FundChannelEvidence({ code }: { code: string }) {
  const query = useQuery({queryKey:['funds', code, 'channel-evidence'], queryFn:({signal}) => contentApi.fundChannel(code, signal)})
  const data = query.data
  const posts = data?.posts ?? []
  const reads = posts.length && posts.every(p => p.readCount != null) ? posts.reduce((sum,p) => sum + p.readCount!, 0) : null
  return <section id="channel-evidence" className="space-y-4 rounded-lg border border-border bg-card p-4">
    <h2 className="panel-title-art">蚂蚁财富渠道运营</h2>
    {query.isError ? <PanelFeedback title="渠道数据加载失败" onRetry={() => void query.refetch()}/> : !data ? <Skeleton className="h-20"/> : <>
      <dl className="grid grid-cols-3 divide-x divide-border rounded-md border border-border bg-muted py-4 text-xs text-foreground/72 [&>section]:px-3">
        <section><dt>披露持有人</dt><dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl">{num(data.holders,0)}</dd>{data.reportDate && <dd>{data.reportDate}</dd>}</section>
        <section><dt>近 30 天关联帖子</dt><dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl">{data.contentVisible ? posts.length : EMPTY}</dd></section>
        <section><dt>关联帖子阅读量</dt><dd className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-foreground sm:text-2xl">{num(reads,0)}</dd></section>
      </dl>
      {!data.contentVisible && <p className="text-xs text-muted-foreground">关联内容超出当前账户可见范围</p>}
      {!!posts.length && <details><summary className="cursor-pointer text-sm font-medium">查看 {posts.length} 篇关联原帖</summary>
        <ul className="max-h-96 divide-y divide-border overflow-auto">{posts.map(p => <li key={p.contentId} className="py-3 text-sm">
          {p.targetUrl && /^(https?:\/\/|alipays:\/\/)/i.test(p.targetUrl) ? <a href={p.targetUrl} target="_blank" rel="noreferrer" className="font-medium hover:underline">{p.title || p.summary || '查看原帖'} ↗</a> : <strong>{p.title || p.summary || '未披露标题'}</strong>}
          <p className="mt-1 text-xs text-muted-foreground">{p.bloggerName ?? '作者未披露'} · {p.publishedAt?.slice(0,10) ?? EMPTY} · 阅读 {num(p.readCount,0)}</p>
        </li>)}</ul></details>}
    </>}
  </section>
}
