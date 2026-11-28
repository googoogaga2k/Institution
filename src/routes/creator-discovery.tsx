import { InfoTip } from '@/components/ui/tooltip'
import { Sparkline } from '@/components/charts'
import { CreatorIdentity } from '@/components/creator-identity'
import { FavoriteButton } from '@/components/favorite-button'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { plazaPanel as panel } from '@/components/layout/plaza'
import { creatorAttributeLabel, creatorDisplayName, creatorStylesLabel } from '@/lib/creator-labels'
import type { CreatorDirectoryEntry, CreatorRow } from '@/lib/creator-api'
import { EMPTY, num } from '@/lib/format'
import { compactCount, CREATOR_CONTENT_SIGNALS, creatorContentSignals, discoveryStats, type ContentIndex, type CreatorContentSignal } from './creator-discovery-data'
import { CreatorHoldingFolders } from './creator-holding-folders'

type Stats = ReturnType<typeof discoveryStats>

export function CreatorInsightStrip({
  stats,
  rows,
  content,
  contentReady,
  directoryReady,
  leads,
  contentSignal,
  onSelectContent,
  onSelectFans,
  onSelectLeads,
  onRetry,
}: {
  stats: Stats
  rows: Pick<CreatorDirectoryEntry, 'id' | 'fans'>[]
  content: ContentIndex
  contentReady: boolean
  directoryReady: boolean
  leads?: number
  contentSignal?: CreatorContentSignal
  onSelectContent: (signal: CreatorContentSignal) => void
  onSelectFans: () => void
  onSelectLeads: () => void
  onRetry?: () => void
}) {
  const metrics = [
    ...CREATOR_CONTENT_SIGNALS.map(signal => ({
      label: creatorContentSignals[signal].label,
      count: contentReady ? rows.filter(row => creatorContentSignals[signal].matches(content.get(row.id))).length : undefined,
      ready: contentReady,
      pressed: contentSignal === signal,
      onSelect: () => onSelectContent(signal),
    })),
    {
      label: '粉丝 ≥ 50 万',
      count: directoryReady ? rows.filter(row => Number(row.fans ?? 0) >= 500_000).length : undefined,
      ready: directoryReady,
      pressed: undefined,
      onSelect: onSelectFans,
    },
    {
      label: '近 30 日买入本公司基金',
      count: leads,
      ready: directoryReady,
      pressed: undefined,
      onSelect: onSelectLeads,
    },
  ]

  return (
    <section aria-label="达人指标与内容活跃度" className="grid min-w-0 gap-3 lg:grid-cols-12">
      <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs lg:col-span-8">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">达人指标</h2>
          <InfoTip size="xsm" label="达人指标口径" content="互动和篇均点赞使用所选内容周期，篇均点赞仅统计已取得点赞数的帖子。买入按近 30 日本公司基金已确认交易统计。" />
        </header>
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {metrics.map(({ label, count, ready, pressed, onSelect }) => (
            <button
              key={label}
              type="button"
              aria-pressed={pressed}
              disabled={!ready}
              onClick={onSelect}
              className="flex cursor-pointer flex-col gap-1 p-3.5 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-default aria-pressed:bg-surface-hover aria-pressed:text-primary"
            >
              <span className="text-xs font-medium">{label}</span>
              <strong className="tabular text-lg font-bold">
                {count === undefined ? EMPTY : num(count, 0) + ' 位'}
              </strong>
            </button>
          ))}
        </div>
      </div>
      <article className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs lg:col-span-4">
        <h2 className="text-sm font-semibold text-foreground">内容活跃度</h2>
        {onRetry ? (
          <PanelFeedback title="内容加载失败" onRetry={onRetry} />
        ) : contentReady && stats.posts > 0 ? (
          <>
            <p className="mt-2 text-xs text-foreground/72">
              <b className="tabular text-base text-foreground">{stats.active}</b> 位达人发布{' '}
              <b className="tabular text-base text-foreground">{stats.posts}</b> 篇内容
            </p>
            {stats.days.length > 1 && (
              <Sparkline label="每日采集发文量" labels={stats.days} data={stats.dailyPosts} interactive height={46} variant="area" />
            )}
          </>
        ) : contentReady ? (
          <DataPlaceholder size="compact" title="本期暂无采集发文" />
        ) : (
          <p className="mt-3 text-xs text-ink-tertiary">正在加载内容…</p>
        )}
      </article>
    </section>
  )
}

function Figure({ title, value }: { title: string; value: number | null | undefined }) {
  return (
    <section className="flex min-w-0 flex-col-reverse">
      <dt className="mt-1 text-xs text-(--plaza-subtle)">{title}</dt>
      <dd className="tabular text-base font-semibold">{compactCount(value)}</dd>
    </section>
  )
}

export function FeaturedCreators({
  rows,
  content,
  ready,
}: {
  rows: CreatorRow[]
  content: ContentIndex
  ready: boolean
}) {
  return (
    <section className={panel + ' overflow-hidden p-4 sm:p-5'} aria-label="热门达人推荐">
      <header className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="panel-title-art">热门达人推荐</h2>
        <span className="text-xs text-ink-tertiary sm:hidden">左右滑动查看</span>
      </header>
      <ul className="max-sm:-mx-1 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-1 max-sm:pb-1 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
        {rows.map(row => {
          const name = creatorDisplayName(row.name, row.id)
          const item = content.get(row.id)
          const styles = creatorStylesLabel(row.styleTags)
          const subtitle = [creatorAttributeLabel(row.accountAttr), ...row.platforms.map(p => p.name)].filter(Boolean).join(' · ')
          const story = item?.latest?.title || item?.latest?.summary
          return (
            <li
              key={row.id}
              className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-4 transition-colors hover:border-foreground/25 focus-within:border-primary/40 max-sm:w-[78vw] max-sm:max-w-[18.5rem] max-sm:shrink-0 max-sm:snap-start"
            >
              <header className="flex items-start justify-between gap-2">
                <CreatorIdentity id={row.id} name={name} avatar={row.avatarUrl} subtitle={subtitle} />
                <FavoriteButton
                  kind="creator"
                  id={row.id}
                  name={name}
                  showLabel
                  className="rounded-md! border! border-border! bg-card! text-foreground/72! hover:text-primary!"
                />
              </header>
              <p className="my-3.5 line-clamp-2 min-h-10 text-sm text-(--plaza-subtle)">
                {story || (styles !== EMPTY ? `赛道：${styles}` : ready ? '当前周期暂无采集发文' : '发文数据暂不可用')}
              </p>
              <dl className="mt-auto grid grid-cols-3 gap-1 border-t border-border/65 pt-3">
                <Figure title="粉丝" value={row.fans == null ? null : Number(row.fans)} />
                <Figure title="平均点赞" value={item?.measuredLikes ? item.likes / item.measuredLikes : null} />
                <Figure title="采集互动" value={ready ? item?.interactions : null} />
              </dl>
              <CreatorHoldingFolders creator={row} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
