import { overlaySize } from '@/components/layout/overlay-size'
import { ArrowUpRight, MessageSquareText } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Drawer, DrawerHeader } from '@/components/ui/drawer'
import { Layout, LayoutContent } from '@/components/ui/layout'
import { PersonAvatar } from '@/components/person-avatar'
import { CreatorProfileContent } from '@/components/creator-profile-content'
import { PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { Skeleton } from '@/components/page-skeleton'
import { creatorApi, creatorKeys, type CreatorRow } from '@/lib/creator-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { sentimentApi, sentimentKeys, productPlatformName } from '@/lib/sentiment-api'
import { session } from '@/lib/session'

function toneStyle(tone?: string) {
  if (tone === 'negative') return 'bg-destructive/12 text-destructive'
  if (tone === 'positive') return 'bg-negative/12 text-negative'
  return 'bg-muted text-foreground/72'
}

function toneLabel(tone?: string) {
  if (tone === 'negative') return '负面'
  if (tone === 'positive') return '正面'
  if (tone === 'neutral') return '中性'
  return '未标注'
}

export function CreatorQuickView({ creator, onClose }: { creator: CreatorRow; onClose: () => void }) {
  const name = creatorDisplayName(creator.name, creator.id)
  const actor = session.get()?.account.id
  const detail = useQuery({
    queryKey: creatorKeys.detail(creator.id),
    queryFn: ({ signal }) => creatorApi.profile(creator.id, signal),
  })
  const sentiment = useQuery({
    queryKey: sentimentKeys.platformPosts(actor, { view: 'creator', creatorId: creator.id, span: 30, page: 1, sample: false }),
    queryFn: ({ signal }) => sentimentApi.platformPosts({ view: 'creator', creatorId: creator.id, span: 30, page: 1, sample: false }, signal),
  })

  const profile = detail.data
  const subtitle = creator.platforms.map(platform => platform.name).join(' · ')
  const onOpenChange = (open: boolean) => { if (!open) onClose() }
  const posts = (sentiment.data?.items ?? []).slice(0, 3)
  const counts = sentiment.data?.counts ?? []
  const neg = counts.filter(c => c.tone === 'negative').reduce((s, c) => s + c.total, 0)
  const pos = counts.filter(c => c.tone === 'positive').reduce((s, c) => s + c.total, 0)
  const totalPosts = counts.reduce((s, c) => s + c.total, 0)

  return (
    <Drawer hasScrim isOpen onOpenChange={onOpenChange} label={name + ' 达人速览'} width={overlaySize.drawer.detail}>
      <Layout
        padding={4}
        defaultHasDividers
        header={
          <DrawerHeader
            hasDivider
            startContent={<PersonAvatar name={name} src={profile?.avatarUrl ?? creator.avatarUrl} />}
            title={name}
            subtitle={subtitle}
            endContent={
              <div className="flex shrink-0 items-center gap-1.5">
                <DetailLink
                  to="/creators/$creatorId"
                  params={{ creatorId: creator.id }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  完整档案 <ArrowUpRight size={13} />
                </DetailLink>
              </div>
            }
            onOpenChange={onOpenChange}
          />
        }
        content={
          <LayoutContent label="达人速览内容">
            <div className="space-y-4 py-2">
              <section aria-label="近30天舆情与发文快照" className="rounded-lg border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <MessageSquareText size={14} className="text-foreground/72" /> 近 30 天社区舆情快照
                  </h3>
                  <div className="flex items-center gap-2 text-[11px] tabular text-ink-tertiary">
                    <span>共 {totalPosts} 条</span>
                    <span className="text-negative">正面 {pos}</span>
                    {neg > 0 && <span className="text-destructive">负面 {neg}</span>}
                  </div>
                </div>
                {sentiment.isPending ? (
                  <Skeleton className="mt-3 h-16 w-full" />
                ) : posts.length === 0 ? (
                  <p className="mt-2.5 text-xs text-muted-foreground">近 30 天暂无采集到该达人公开原帖。</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {posts.map(post => (
                      <li key={post.ref} className="rounded-xl border border-border/70 bg-card/90 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            {productPlatformName(post.platform)} · {post.publishedAt?.slice(0, 10) || '近期'}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${toneStyle(post.tone)}`}>
                            {toneLabel(post.tone)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 font-medium text-foreground">{post.title || post.summary}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {detail.isPending ? (
                <Skeleton className="h-48 w-full" />
              ) : detail.isError ? (
                <PanelFeedback title="达人速览加载失败" onRetry={() => void detail.refetch()} />
              ) : (
                profile && <CreatorProfileContent key={profile.id} profile={profile} />
              )}
            </div>
          </LayoutContent>
        }
      />
    </Drawer>
  )
}
