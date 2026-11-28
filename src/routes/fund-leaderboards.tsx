import { useMemo } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { plazaPanel } from '@/components/layout/plaza'
import { Skeleton } from '@/components/page-skeleton'
import { PlatformIcon, platformLabel } from '@/components/platform-icon'
import { PlazaRail } from '@/components/plaza-rail'
import type { BoardRow, Boards } from '@/lib/channel-api'
import { cn } from '@/lib/utils'

const platformNames: Record<string, string> = {
  ant_wealth: '蚂蚁财富', antfortune: '蚂蚁财富', jd_finance: '京东金融', jdjr: '京东金融',
  xueqiu: '雪球', snowball: '雪球', tiantian_fund: '天天基金', eastmoney: '天天基金',
}
export const boardPlatformName = (channel: string) => platformNames[channel.toLowerCase()] ?? platformLabel(channel)
const primaryPlatforms = ['蚂蚁财富', '京东金融', '雪球', '天天基金']
type Ranking = { id: string; platform: string; channel: string; boardCode: string; title: string; rows: BoardRow[] }

function rankingsOf(rows: BoardRow[]): Ranking[] {
  const groups = new Map<string, Ranking>()
  for (const row of rows) {
    if (!row.channel || !row.boardCode || row.rankNo < 1) continue
    const id = row.channel + '/' + row.boardCode
    const platform = boardPlatformName(row.channel)
    const ranking = groups.get(id) ?? {
      id, platform, channel: row.channel, boardCode: row.boardCode, title: row.boardName || row.boardCode, rows: [],
    }
    ranking.rows.push(row)
    groups.set(id, ranking)
  }
  const all = [...groups.values()]
  all.forEach(board => board.rows.sort((a, b) => a.rankNo - b.rankNo))
  const firstByPlatform = new Map<string, Ranking>()
  for (const board of all) {
    if (!firstByPlatform.has(board.platform)) firstByPlatform.set(board.platform, board)
  }
  const platforms = new Set([...primaryPlatforms, ...firstByPlatform.keys()])
  const first = [...platforms].flatMap(platform => {
    const board = firstByPlatform.get(platform)
    return board ? [board] : []
  })
  return [...first, ...all.filter(board => firstByPlatform.get(board.platform) !== board)]
}

function FundRanks({ board }: { board: Ranking }) {
  const rows = board.rows.slice(0, 3)
  return (
    <ol aria-label={board.platform + board.title} className="mt-1.5 divide-y divide-border/70">
      {rows.map(row => {
        const leading = row.rankNo === 1
        const name = row.fundName || row.fundCode
        const rowClass = cn(
          'flex min-h-9 min-w-0 items-center gap-2.5 rounded-md px-2.5 py-1 text-sm text-foreground',
          leading && 'bg-primary/5 font-semibold',
        )
        const contents = <>
          <span className={cn(
            'figure inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-xs font-semibold',
            leading ? 'bg-primary/10 text-primary' : 'text-ink-secondary',
          )}>
            {row.rankNo}
          </span>
          <span className="min-w-0 truncate">{name}</span>
        </>
        return (
          <li key={row.rankNo + '-' + row.fundCode} value={row.rankNo}>
            {row.fundCode ? (
              <DetailLink
                to="/fund/$code"
                params={{ code: row.fundCode }}
                title={name ?? undefined}
                className={cn(rowClass, 'hover:bg-primary/8 hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors')}
              >
                {contents}
              </DetailLink>
            ) : (
              <div className={rowClass}>{contents}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function FundLeaderboards({ boards }: {
  boards: UseQueryResult<Boards, Error>
}) {
  const rankings = useMemo(() => rankingsOf(boards.data?.rows ?? []), [boards.data])
  const unavailable = boards.isError && !boards.data
  const date = boards.data?.statDate
  const platforms = new Set(rankings.map(board => board.platform))
  const unavailablePlatforms = primaryPlatforms.filter(platform => !platforms.has(platform))
  const panelClass = plazaPanel + ' @container/leaderboards p-4 lg:col-span-8 sm:p-5'

  if (!rankings.length) {
    return <section className={panelClass}>
      <h2 className="panel-title-art">平台排行榜</h2>
      {boards.isPending ? <Skeleton className="mt-2 h-36" />
        : unavailable ? <PanelFeedback title="平台榜单加载失败" onRetry={() => void boards.refetch()} />
        : <DataPlaceholder size="compact" title="本期暂无榜单记录" />}
    </section>
  }

  const railWidth = platforms.size === 1
    ? 'basis-full'
    : cn(
        'basis-[85%] @lg/leaderboards:basis-[calc((100%-0.375rem)/2)]',
        rankings.length > 2 && '@3xl/leaderboards:basis-[calc((100%-0.75rem)/3)]',
      )
  const controls = <>
    {date && <time dateTime={date} className="mr-1 text-xs tabular-nums text-ink-secondary">{date}</time>}
    <Link to="/channels" search={{ date: date ?? undefined }} className="inline-flex items-center rounded-sm text-xs text-ink-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring">
      完整榜单<ChevronRight size={14} aria-hidden/>
    </Link>
  </>
  const items = rankings.map(board => (
    <article key={board.id} className={cn('@container/leaderboard min-w-0 shrink-0 snap-start', railWidth)}>
      <header className="relative isolate flex min-h-12 items-center gap-2 rounded-md bg-muted px-2.5 py-2">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 end-16 -z-10 hidden w-2/5 overflow-clip [mask-image:linear-gradient(90deg,transparent,black_38%,black_76%,transparent)] @sm/leaderboard:block"
        >
          <span className="absolute -top-24 end-0 size-40 rounded-full border border-primary/12 bg-primary/3"/>
          <span className="absolute -top-28 end-5 size-48 rounded-full border border-primary/10"/>
        </span>
        <PlatformIcon name={board.platform}/>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">{board.platform}</h3>
          <p title={board.title} className="truncate text-xs text-ink-secondary">{board.title}</p>
        </div>
        <Link
          to="/channels"
          search={{ channel: board.channel, board: board.boardCode, date: date ?? undefined }}
          aria-label={'完整榜，' + board.platform + board.title}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-sm text-xs text-ink-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        >
          完整榜<ChevronRight size={12} aria-hidden/>
        </Link>
      </header>
      <FundRanks board={board}/>
    </article>
  ))

  return (
    <section className={panelClass}>
      {rankings.length === 1 ? (
        <>
          <header className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="panel-title-art mr-auto">平台排行榜</h2>
            {controls}
          </header>
          {items}
        </>
      ) : (
        <PlazaRail label="平台排行榜" controls={controls}>
          {items}
        </PlazaRail>
      )}
      {unavailablePlatforms.length > 0 && (
        <p className="mt-2.5 border-t border-border/75 pt-2 text-xs text-ink-secondary">
          <span className="mr-2 text-ink-tertiary">本期暂无榜单记录</span>{unavailablePlatforms.join('、')}
        </p>
      )}
    </section>
  )
}
