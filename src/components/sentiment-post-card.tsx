import { MessageCircle } from 'lucide-react'
import { PlatformIdentity } from '@/components/platform-icon'
import { Badge } from '@/components/ui/badge'
import { ClickableCard } from '@/components/ui/card'
import type { ProductEvidence, ProductTone } from '@/lib/sentiment-api'

export const toneLabels = { positive: '正面', neutral: '中性', negative: '负面', unrated: '未判定' } as const
const toneColors = { positive: 'blue', neutral: 'gray', negative: 'red', unrated: 'gray' } as const
export function ToneTag({ tone }: { tone: ProductTone }) {
  return <Badge size="sm" label={toneLabels[tone]} color={toneColors[tone]} />
}

export function postTitle(post: ProductEvidence) {
  return post.title?.trim() || post.summary?.trim().split('\n')[0].slice(0, 72) || '无标题帖子'
}

export function SentimentPostCard({ post, onOpen }: { post: ProductEvidence; onOpen: (post: ProductEvidence) => void }) {
  const title = postTitle(post)
  return (
    <ClickableCard aria-label={'查看帖子 · ' + title} padding={3} onClick={() => onOpen(post)}>
      <div className="flex min-w-0 flex-col gap-2.5 text-left">
        <div className="flex items-center justify-between gap-2">
          <ToneTag tone={post.tone} />
          <span className="truncate text-xs text-muted-foreground">
            <PlatformIdentity name={post.platform} />
          </span>
        </div>
        <div>
          <h3 className="line-clamp-2 text-sm font-semibold leading-5 wrap-break-word">{title}</h3>
          {post.summary && post.summary !== title && (
            <p className="mt-1 line-clamp-2 text-xs leading-5 wrap-break-word text-muted-foreground">{post.summary}</p>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">{post.author}</span>
          {post.publishedAt && (
            <time className="shrink-0 tabular-nums" dateTime={post.publishedAt}>
              {post.publishedAt.slice(5, 10)}
            </time>
          )}
          {post.commentCount != null && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 tabular-nums" aria-label={post.commentCount + ' 条评论'}>
              <MessageCircle size={13} aria-hidden />
              {post.commentCount}
            </span>
          )}
        </div>
      </div>
    </ClickableCard>
  )
}
