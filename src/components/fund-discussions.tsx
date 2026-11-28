import { useCallback, useId, useRef, useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { ArrowUpRight, Eye, Heart, MessageSquare, Pin, Play } from 'lucide-react'
import { contentApi, type FundDiscussion } from '@/lib/content-api'
import { beijingDate, publicHttpsUrl } from '@/lib/creator-collection'
import { useScrollEnd } from '@/lib/hooks/use-scroll-end'
import { CreatorCardSurface } from '@/components/creator-card-surface'
import { CreatorIdentity } from '@/components/creator-identity'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { Button } from '@/components/ui/button'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { panelClass } from '@/components/compare-workspace'

const platforms = [{ value: 'ant_wealth', label: '蚂蚁财富' }] as const

function MediaPreview({ url, video, index }: { url: string; video: boolean; index: number }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [thumbnailFailed, setThumbnailFailed] = useState(false)
  const label = (video ? '预览视频' : '预览图片') + ' ' + (index + 1)
  return <Dialog label={label} isOpen={open} onOpenChange={next => {
    if (next) setFailed(false)
    setOpen(next)
  }} width="56rem"
    trigger={<button type="button" aria-label={label}
      className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted text-ink-secondary hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
      {video ? <Play size={22} aria-hidden/> : thumbnailFailed ? <span className="px-1 text-xs">图片暂不可用</span>
        : <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setThumbnailFailed(true)} className="size-full object-cover"/>}
    </button>}>
    <DialogHeader title={label} onOpenChange={setOpen}/>
    <div className="min-h-0 overflow-auto p-4">
      {failed ? <DataPlaceholder size="compact" title={video ? '视频暂时无法播放' : '图片暂时无法加载'}/>
        : video ? <video src={url} controls playsInline preload="metadata" aria-label={label}
          onError={() => setFailed(true)} className="mx-auto max-h-[65dvh] w-full rounded-md bg-black"/>
          : <img src={url} alt={'讨论帖图片 ' + (index + 1)} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="mx-auto max-h-[65dvh] max-w-full rounded-md object-contain"/>}
      {failed && <a href={url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">
        打开媒体来源<ArrowUpRight size={14} aria-hidden/>
      </a>}
    </div>
  </Dialog>
}

function DiscussionCard({ row }: { row: FundDiscussion }) {
  const [full, setFull] = useState(false)
  const [comments, setComments] = useState(false)
  const commentId = useId()
  const text = row.content ?? ''
  const time = beijingDate(row.publishTime, true)
  const displayAuthor = row.authorNick ?? '匿名持有人'
  const media = [...new Set(row.mediaUrls.flatMap(url => publicHttpsUrl(url) ?? []))]
  return <CreatorCardSurface>
    <div className="grid min-w-0 gap-2.5 p-4">
      <header className="flex items-start justify-between gap-2">
        <CreatorIdentity id={row.creatorId} name={displayAuthor} avatar={publicHttpsUrl(row.authorAvatar)}
          subtitle={time ? <time dateTime={row.publishTime ?? undefined} className="figure text-xs text-ink-secondary">{time.slice(5)}</time> : '发布时间未披露'}/>
        {row.sticky && <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-xs text-ink-secondary"><Pin size={12} aria-hidden/>置顶</span>}
      </header>
      {row.title && row.title !== text && <h3 className="text-sm font-semibold">{row.title}</h3>}
      {text && <p className={'break-words whitespace-pre-line text-sm leading-relaxed ' + (full ? '' : 'line-clamp-3')}>{text}</p>}
      {text.length > 100 && <Button variant="link" size="xs" className="w-fit px-0" aria-expanded={full} label={full ? '收起正文' : '展开正文'} onClick={() => setFull(!full)}/>}
      {!!media.length && <div className="flex flex-wrap gap-2">
        {media.map((url, index) => <MediaPreview key={url} url={url} index={index}
          video={/\.(?:mp4|m3u8|webm)(?:[?#]|$)/i.test(url) ||
            (row.feedType === 'VIDEO' && !/\.(?:avif|gif|jpe?g|png|webp)(?:[?#]|$)/i.test(url))}/>)}
      </div>}
    </div>
    <footer className="border-t border-border px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
        <Button variant="ghost" size="xs" className="min-h-7 px-1.5"
          label={row.replyCount == null ? '查看评论' : '评论 ' + row.replyCount}
          icon={<MessageSquare size={13} aria-hidden/>} aria-expanded={comments} aria-controls={commentId} onClick={() => setComments(!comments)}/>
        {row.praiseCount != null && <span className="figure inline-flex items-center gap-1" aria-label={'点赞 ' + row.praiseCount}><Heart size={13} aria-hidden/>{row.praiseCount}</span>}
        {row.readCount != null && <span className="figure inline-flex items-center gap-1" aria-label={'阅读 ' + row.readCount}><Eye size={13} aria-hidden/>{row.readCount}</span>}
      </div>
      <div id={commentId} hidden={!comments} className="mt-2 rounded-md bg-muted/65 px-3">
        {row.replies.length > 0 ? <>
          <ul className="divide-y divide-border">{row.replies.map((reply, index) => <li key={index} className="grid gap-1 py-2.5">
            <div className="flex flex-wrap items-baseline gap-2 text-xs">
              <strong className="font-medium">{reply.author || '匿名用户'}</strong>
              {reply.publishedAt && <span className="figure text-ink-secondary">{beijingDate(reply.publishedAt, true)}</span>}
            </div>
            <p className="break-words whitespace-pre-line text-sm">{reply.content}</p>
          </li>)}</ul>
          {row.replyCount != null && row.replies.length < row.replyCount && <p className="border-t border-border py-2 text-xs text-ink-secondary">已采集 {row.replies.length} 条评论</p>}
        </> : <p className="py-2.5 text-xs text-ink-secondary">{row.replyCount === 0 ? '暂无评论' : '暂无已采集的评论正文'}</p>}
      </div>
    </footer>
  </CreatorCardSurface>
}

export function FundDiscussions({ code }: { code: string }) {
  const [platform, setPlatform] = useState<(typeof platforms)[number]['value']>('ant_wealth')
  const tabId = useId()
  const scroll = useRef<HTMLDivElement>(null)
  const query = useInfiniteQuery({
    queryKey: ['funds', code, 'discussions', platform],
    queryFn: ({ pageParam, signal }) => contentApi.fundDiscussions(code, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: last => last.nextBefore ?? undefined,
    staleTime: 60_000,
  })
  const rows = [...new Map(query.data?.pages.flatMap(page => page.items.map(row => [row.feedId, row] as const))).values()]
  const load = useCallback(() => void query.fetchNextPage({ cancelRefetch: false }), [query.fetchNextPage])
  const end = useScrollEnd(query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError, load, scroll)
  return <article id="fund-discussions" className={panelClass + ' flex h-[var(--fund-feed-height)] min-h-0 flex-col scroll-mt-20'}>
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="panel-title-art">讨论区</h2>
      {rows.length > 0 && <span className="text-xs text-ink-secondary" aria-live="polite">近 30 天 · 已加载 {rows.length} 条</span>}
    </header>
    <ViewTabs value={platform} items={platforms} onSelect={setPlatform} label="讨论区平台" panelId={tabId}/>
    <div ref={scroll} role="region" aria-label="讨论帖子" tabIndex={0}
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-2 focus-visible:outline-ring">
      <ViewTabPanel id={tabId} value={platform} tabIndex={-1} className="min-w-0">
        {query.isPending ? <Skeleton className="h-24"/> : !query.data && query.isError
          ? <PanelFeedback title="讨论区帖子读取失败" onRetry={() => void query.refetch()}/>
          : rows.length ? <ul className="grid gap-3">{rows.map(row => <li key={row.feedId}><DiscussionCard row={row}/></li>)}</ul>
            : <DataPlaceholder size="compact" title="近 30 天暂无已采集讨论"/>}
        {query.isFetchingNextPage && <p role="status" className="py-3 text-center text-xs text-ink-secondary">正在加载更多讨论</p>}
        {query.isFetchNextPageError && <PanelFeedback title="更多讨论读取失败" onRetry={load}/>}
        <div ref={end} className="h-px" aria-hidden/>
      </ViewTabPanel>
    </div>
  </article>
}
