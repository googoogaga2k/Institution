import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { dataTableLink } from '@/components/layout/data-page'
import { Skeleton } from '@/components/page-skeleton'
import { PlatformIdentity } from '@/components/platform-icon'
import { postTitle, ToneTag } from '@/components/sentiment-post-card'
import { Token } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { picks } from '@/lib/picks'
import { isAlipayPostLink, sentimentApi, sentimentTopics, type ProductEvidence, type SentimentView } from '@/lib/sentiment-api'

function PostImages({ images }: { images: string[] }) {
  const [selected, select] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const available = images.filter(image => !failed.includes(image))
  const index = Math.min(selected, available.length - 1)
  if (index < 0) return null
  return (
    <figure className="space-y-2">
      <img
        src={available[index]}
        alt={'原帖配图 ' + (index + 1)}
        referrerPolicy="no-referrer"
        className="max-h-[45dvh] w-full rounded-lg bg-muted/40 object-contain"
        onError={() => setFailed(old => [...old, available[index]])}
      />
      {available.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto">
          {available.map((url, i) => (
            <button
              key={url}
              type="button"
              aria-label={'查看第 ' + (i + 1) + ' 张配图'}
              aria-pressed={index === i}
              className="shrink-0 rounded-md border-2 border-transparent p-0.5 aria-pressed:border-primary"
              onClick={() => select(i)}
            >
              <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-10 rounded object-cover" />
            </button>
          ))}
        </div>
      )}
    </figure>
  )
}

export function SentimentPostDetail({
  post,
  view,
  sample,
  actor,
  fundName,
  canHandle,
  hasCase,
  creatingCase,
  caseError,
  onCase,
  onQuote,
  onClose,
}: {
  post: ProductEvidence
  view: SentimentView
  sample: boolean
  actor?: string
  fundName?: string
  canHandle: boolean
  hasCase: boolean
  creatingCase: boolean
  caseError?: string
  onCase: () => void
  onQuote: () => void
  onClose: () => void
}) {
  const postId = post.ref.split(':')[1]
  const detail = useQuery({
    queryKey: ['sentiments', 'post-detail', actor, view, sample, postId],
    queryFn: ({ signal }) => sentimentApi.postDetail(postId, view, sample, signal),
  })
  const data = detail.data
  const pickKey = 'sentiment:' + (sample ? 'sample:' : '') + post.ref
  const saved = useSyncExternalStore(picks.subscribe, picks.get).some(item => item.key === pickKey)
  const title = postTitle(post)
  const handle = post.tone === 'negative' && canHandle && (view === 'company' || post.fundCode)
  const metrics = [
    ['阅读', post.readCount],
    ['评论', post.commentCount],
    ['点赞', data?.likes],
    ['转发', data?.reposts],
  ] as const
  const tags = [...new Set(data?.tags.map(tag => sentimentTopics.find(topic => topic.value === tag)?.label ?? tag) ?? [])]

  return (
    <Card padding={0} className="overflow-hidden border-primary/25 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-tertiary">
          <span className="text-sm font-semibold text-foreground">原帖正文与归因</span>
          <PlatformIdentity name={post.platform} />
          <span>{post.type}</span>
          {sample && <span>· 样例数据</span>}
        </div>
        <button
          type="button"
          aria-label="收起帖子详情"
          onClick={onClose}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-ink-tertiary hover:bg-muted hover:text-foreground"
        >
          <X size={14} aria-hidden /> 收起
        </button>
      </header>

      <article className="space-y-5 p-5 sm:p-6">
        <header className="space-y-2">
          <h2 className="text-lg leading-snug font-semibold wrap-break-word">{title}</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {post.author && <span>{post.author}</span>}
            {post.publishedAt && <time dateTime={post.publishedAt}>发布 {post.publishedAt.replace('T', ' ').slice(0, 16)}</time>}
            {post.observedAt && <time dateTime={post.observedAt}>采集 {post.observedAt.replace('T', ' ').slice(0, 16)}</time>}
            {!sample && post.url && (
              <a
                className={dataTableLink}
                href={post.url}
                target={isAlipayPostLink(post.url) ? undefined : '_blank'}
                rel="noreferrer"
              >
                打开原帖 ↗
              </a>
            )}
          </div>
        </header>

        <div className="grid items-start gap-6 min-[800px]:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="min-w-0 space-y-5">
            {data && <PostImages images={data.images} />}
            {(data?.body || post.summary) && (
              <section aria-label={data?.body ? '原帖正文' : '帖子摘要'}>
                {!data?.body && <h3 className="mb-2 text-xs text-muted-foreground">帖子摘要</h3>}
                <p className="whitespace-pre-wrap text-sm leading-7 wrap-break-word">{data?.body || post.summary}</p>
              </section>
            )}
            {detail.isError && <PanelFeedback title="原帖详情加载失败" onRetry={() => void detail.refetch()} />}
            {detail.isFetching && !data && <Skeleton className="h-16" />}
            {data && (
              <section className="border-t border-border pt-4">
                <h3 className="mb-3 text-sm font-semibold">
                  评论
                  {data.comments.length > 0 && <span className="ml-2 font-normal text-muted-foreground">已采集 {data.comments.length} 条</span>}
                </h3>
                {data.comments.length ? (
                  <ul className="divide-y divide-border">
                    {data.comments.map((comment, i) => (
                      <li key={i} className="py-2.5">
                        {comment.author && <span className="text-xs font-semibold">{comment.author}</span>}
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 wrap-break-word">{comment.content}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <DataPlaceholder
                    size="compact"
                    title={
                      post.commentCount == null
                        ? '暂无评论数据'
                        : post.commentCount === 0
                          ? '暂无评论'
                          : '平台记录 ' + post.commentCount + ' 条评论，暂未采集评论正文。'
                    }
                  />
                )}
              </section>
            )}
          </div>

          <aside className="space-y-4 rounded-lg border border-border bg-surface-subtle p-4 text-xs">
            <div>
              <h3 className="mb-1.5 font-semibold text-foreground">情绪结论</h3>
              <ToneTag tone={post.tone} />
            </div>
            {data && !sample && (
              <section>
                <h3 className="mb-1 font-semibold text-foreground">发布关系</h3>
                <p>{{ commissioned: '已核实受托发布', natural: '已核实自然讨论', unknown: '关系未核实' }[data.relationship]}</p>
                {data.orderIds.map(id => (
                  <DetailLink key={id} to="/account" search={{ id }} className={dataTableLink}>
                    查看关联委托
                  </DetailLink>
                ))}
              </section>
            )}
            {post.signalNote && (
              <div>
                <h3 className="mb-1 font-semibold text-foreground">关联线索</h3>
                <p className="leading-5 text-muted-foreground">{post.signalNote}</p>
              </div>
            )}
            {post.fundCode && (
              <div>
                <h3 className="mb-1 font-semibold text-foreground">关联基金</h3>
                <DetailLink to="/fund/$code" params={{ code: post.fundCode }} className="font-medium text-primary hover:underline">
                  {fundName || post.fundCode}
                </DetailLink>
                <span className="mt-0.5 block font-mono text-muted-foreground">{post.fundCode}</span>
              </div>
            )}
            {tags.length > 0 && (
              <div>
                <h3 className="mb-1.5 font-semibold text-foreground">标签</h3>
                <div className="flex flex-wrap gap-1">
                  {tags.map(tag => (
                    <Token key={tag} size="sm" color="gray" label={tag} />
                  ))}
                </div>
              </div>
            )}
            {metrics.some(([, value]) => value != null) && (
              <dl className="space-y-1.5 border-t border-border pt-3">
                {metrics.map(
                  ([label, value]) =>
                    value != null && (
                      <div key={label} className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="tabular">{value.toLocaleString('zh-CN')}</dd>
                      </div>
                    ),
                )}
              </dl>
            )}
          </aside>
        </div>
      </article>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface-subtle px-5 py-3">
        {caseError && <span role="alert" className="text-xs text-destructive">{caseError}</span>}
        {handle ? (
          <Button
            label={hasCase ? '已转为舆情处置单' : '转为舆情处置单'}
            isDisabled={hasCase || creatingCase}
            size="sm"
            variant="secondary"
            onClick={onCase}
          />
        ) : (
          <Button
            label={saved ? '已存为选题' : '存为选题'}
            aria-pressed={saved}
            size="sm"
            variant="secondary"
            onClick={() =>
              picks.toggle({
                key: pickKey,
                name: title,
                code: post.fundCode ?? '',
                source: 'sentiment',
                note: post.summary?.slice(0, 150) ?? '',
                at: new Date().toISOString(),
                sample,
              })
            }
          />
        )}
        {actor && post.fundCode && (sample ? (
          <Button label="引用并发起需求" size="sm" onClick={onQuote} />
        ) : (
          <DetailLink to="/account" search={{ create: true, fund: post.fundCode, evidence: post.ref }} className={dataTableLink}>
            引用并发起需求 ›
          </DetailLink>
        ))}
      </footer>
    </Card>
  )
}
