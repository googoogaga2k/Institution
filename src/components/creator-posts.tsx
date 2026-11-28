import { PlatformIdentity } from '@/components/platform-icon'
import { creatorDisplayName } from '@/lib/creator-labels'
import type { CreatorPost } from '@/lib/creator-api'
import { DetailLink } from '@/components/layout/breadcrumbs'

export function CreatorPosts({ posts, showCreator = false, layout = 'list' }: {
  posts: CreatorPost[]; showCreator?: boolean; layout?: 'list' | 'feed'
}) {
  const feed = layout === 'feed'
  return (
    <ul className={feed ? 'grid gap-3' : 'divide-y divide-border'} aria-label={feed ? '已采集帖子' : undefined}>
      {posts.map(post => {
        const title = post.title || (post.targetUrl ? '查看原文' : null)
        const counts = [
          ['阅读', post.readCount],
          ['点赞', post.likeCount],
          ['评论', post.commentCount],
        ] as const
        return (
          <li key={`${post.source}:${post.contentId}`} className={feed
            ? 'min-w-0 space-y-2 rounded-xl border border-border bg-card px-4 py-4 sm:px-5'
            : 'space-y-1.5 px-4 py-3'}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {showCreator ? (
                <DetailLink
                  to="/creators/$creatorId"
                  params={{ creatorId: post.bloggerId }}
                  search={{ kind: 'posts' }}
                  className="text-foreground hover:text-primary"
                >
                  {creatorDisplayName(post.bloggerName, post.bloggerId)}
                </DetailLink>
              ) : null}
              <PlatformIdentity name={post.source}/>
              {post.publishedAt ? (
                <time dateTime={post.publishedAt}>{post.publishedAt.slice(0, 10)} 发布</time>
              ) : post.observedAt ? (
                <time dateTime={post.observedAt}>{post.observedAt.slice(0, 10)} 采集</time>
              ) : null}
            </div>
            {title ? (
              <h3 className={feed ? 'text-base font-semibold leading-snug break-words' : 'text-base font-medium break-words'}>
                {post.targetUrl && /^(https?:\/\/|alipays:\/\/)/i.test(post.targetUrl) ? (
                  <a href={post.targetUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary">{title}</a>
                ) : title}
              </h3>
            ) : null}
            {post.summary ? (
              <p className={`max-w-[800px] whitespace-pre-line break-words leading-relaxed text-foreground ${feed ? 'text-sm' : 'text-xs'}`}>{post.summary}</p>
            ) : !title ? (
              <p className="text-xs text-muted-foreground">平台未返回正文</p>
            ) : null}
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {counts.map(([label, value]) => value == null ? null : (
                <span key={label} className="tabular">{label} {value.toLocaleString('zh-CN')}</span>
              ))}
              {post.fundCodes.map(code => (
                <DetailLink key={code} to="/fund/$code" params={{ code }} className="tabular hover:text-primary">
                  {code}
                </DetailLink>
              ))}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
