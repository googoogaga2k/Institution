import { PlatformIcon, PlatformIdentity, platformLabel } from '@/components/platform-icon'
import { EMPTY } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { X } from 'lucide-react'
import { pixel, proportional, type TableColumn, type TablePlugin } from '@/components/ui/data-table'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton, TableRowsSkeleton } from '@/components/page-skeleton'
import { PageContent } from '@/components/layout/app-shell'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataTablePanel, dataTableLink, PageHeading } from '@/components/layout/data-page'
import { Segmented } from '@/components/segmented'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { FilterMenu } from '@/components/filter-menu'
import { FundCell, ValueCell } from '@/components/entity-cell'
import { channelQueries, type BoardRow, type ChannelMatrix, type Shelf } from '@/lib/channel-api'
import { ChannelDynamicsPanel } from '@/components/channel-dynamics-panel'
import { RankHeatmap, DistributionBar } from '@/components/charts'
import { cn } from '@/lib/utils'

const panels = [
  { value: 'board', label: '榜单' },
  { value: 'dynamics', label: '渠道动态' },
  { value: 'analysis', label: '渠道分析' },
] as const
type Panel = (typeof panels)[number]['value']

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>

function asBoard(row: AstryxRow) {
  return row as unknown as BoardRow
}

function boardRowId(row: BoardRow) {
  return `${row.channel}-${row.boardCode ?? row.boardName ?? ''}-${row.fundCode ?? row.rankNo}`
}

/**
 * 榜单和渠道分析在面板里滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll。
 */
/** 本司行保留原来的淡底。 */
const usRowPlugin: TablePlugin<AstryxRow> = {
  rowModel: 'flat',
  transformBodyRow(props, item) {
    if (asBoard(item).isUs !== true) return props
    return {
      ...props,
      htmlProps: { ...props.htmlProps, className: cn(props.htmlProps.className, 'bg-primary/[0.03]') },
    }
  },
}

const boardColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'rankNo',
    header: '名次',
    width: pixel(64),
    renderCell: row => <span className="font-medium tabular">{asBoard(row).rankNo}</span>,
  },
  {
    key: 'fund',
    header: '基金',
    width: proportional(1, { minWidth: 156 }),
    renderCell: row => {
      const item = asBoard(row)
      return item.fundCode ? (
        <FundCell company={item.owner} code={item.fundCode} name={item.fundName ?? item.fundCode} trailing={item.isUs ? '本公司' : undefined} />
      ) : (
        <span className="text-sm font-medium">{item.fundName ?? EMPTY}</span>
      )
    },
  },
  {
    key: 'prevRank',
    header: '上次名次',
    align: 'end',
    width: pixel(110),
    renderCell: row => <span className="tabular text-muted-foreground">{asBoard(row).delta === 'unknown' ? EMPTY : asBoard(row).prevRank ?? '未上榜'}</span>,
  },
  {
    key: 'delta',
    header: '名次变化',
    align: 'end',
    width: pixel(120),
    renderCell: row => {
      const item = asBoard(row)
      return (
        <span className={cn('text-xs', item.delta === 'new' || item.delta === 'up' ? 'text-positive' : item.delta === 'down' ? 'text-negative' : 'text-muted-foreground')}>
          {rankChange(item)}
        </span>
      )
    },
  },
]

const changeColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'delta',
    header: '变化',
    width: pixel(120),
    renderCell: row => {
      const item = asBoard(row)
      return (
        <span className={cn('text-xs', item.delta === 'down' || item.delta === 'dropped' ? 'text-negative' : 'text-positive')}>
          {rankChange(item)}
        </span>
      )
    },
  },
  {
    key: 'fund',
    header: '基金',
    width: proportional(1, { minWidth: 156 }),
    renderCell: row => {
      const item = asBoard(row)
      return (
        <span>
          {item.fundCode ? (
            <DetailLink to="/fund/$code" params={{ code: item.fundCode }} className="transition-colors hover:text-primary">
              {item.fundName ?? item.fundCode}
            </DetailLink>
          ) : (
            item.fundName ?? EMPTY
          )}
          {item.isUs ? <span className="ml-2 text-xs text-primary">本公司</span> : null}
        </span>
      )
    },
  },
  {
    key: 'rank',
    header: '名次',
    align: 'end',
    width: pixel(140),
    renderCell: row => <span className="text-sm tabular text-muted-foreground">{changePosition(asBoard(row))}</span>,
  },
]

function rankChange(row: BoardRow) {
  if (row.delta === 'dropped') return '移出榜单'
  if (row.delta === 'unknown') return EMPTY
  if (row.delta === 'new' || row.prevRank === null) return '新上榜'
  if (row.prevRank === row.rankNo) return '持平'
  const moved = row.prevRank - row.rankNo
  return moved > 0 ? `上升 ${moved} 位` : `下降 ${-moved} 位`
}

/** 名次说法：新上榜给绝对名次，升降给位移 + 名次 */
function changePosition(row: BoardRow) {
  if (row.delta === 'dropped') return `原第 ${row.prevRank} 名`
  if (row.prevRank === null || row.prevRank === row.rankNo) return `第 ${row.rankNo} 名`
  return row.rankNo < row.prevRank
    ? `↑${row.prevRank - row.rankNo} · 第 ${row.rankNo} 名`
    : `↓${row.rankNo - row.prevRank} · 第 ${row.rankNo} 名`
}

/** 失败态：EmptyState + 重试，不静默吞错 */
function ErrorRetry({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <div className="pt-6">
      <DataTablePanel title={title}>
        <PanelFeedback title="数据加载失败" onRetry={onRetry} />
      </DataTablePanel>
    </div>
  )
}

/** 未采集：渠道榜单来自每日采集快照，采集完成前整页空态而不是报错 */
function EmptyBoard({ title }: { title: string }) {
  return (
    <div>
      <DataTablePanel title={title}>
        <DataPlaceholder title="该日期暂无榜单记录" />
      </DataTablePanel>
    </div>
  )
}

/** 监控一级页：榜单、名次变化、渠道分析都在这里 */
export function ChannelsPage() {
  return (
    <PageContent nav="/channels">
      <Channels />
    </PageContent>
  )
}

export function Channels() {
  const search = useSearch({ from: '/_authenticated/channels' })
  const navigate = useNavigate({ from: '/channels' })
  const panel: Panel = search.view === 'analysis' ? 'analysis' : search.view === 'dynamics' ? 'dynamics' : 'board'
  const date = search.date
  const setPanel = (value: Panel) => {
    void navigate({ search: old => ({ ...old, view: value === 'board' ? undefined : value }), resetScroll: false })
  }

  const analyses = useQuery({
    ...channelQueries.analyses({ date }),
    enabled: panel === 'analysis',
  })
  // 与概览使用同一份当日快照，切换榜单或基金筛选只筛当前快照。
  const boards = useQuery({
    ...channelQueries.boards({ date }),
    enabled: panel === 'board',
  })
  const snapshots = boards.data?.rows
  const droppedSnapshots = boards.data?.dropped
  const focusCode = search.fund
  const channels = useMemo(
    () => [...new Set((snapshots ?? []).flatMap(row => row.channel ? [row.channel] : []))],
    [snapshots],
  )
  const focusRow = focusCode
    ? snapshots?.find(row => row.fundCode === focusCode) ?? droppedSnapshots?.find(row => row.fundCode === focusCode)
    : undefined
  const channel = channels.find(item => item === search.channel) ?? focusRow?.channel ?? channels[0]
  const boardOptions = useMemo(() => {
    const options = new Map<string, string>()
    for (const row of snapshots ?? []) {
      if (row.channel === channel && row.boardCode) options.set(row.boardCode, row.boardName ?? row.boardCode)
    }
    return [...options].map(([value, label]) => ({ value, label }))
  }, [snapshots, channel])
  const selectedBoard = boardOptions.find(item => item.value === search.board)
    ?? boardOptions.find(item => focusRow?.channel === channel && item.value === focusRow?.boardCode) ?? boardOptions[0]
  const board = selectedBoard?.label
  const trendSpan = search.trend ?? 7
  const statDate = boards.data?.statDate
  const shelves = useQuery({
    ...channelQueries.shelves({ channel, date: statDate ?? undefined, fund: focusCode }),
    enabled: panel === 'board' && Boolean(channel && statDate),
  })
  const historyScope = { channel: channel ?? '', board: selectedBoard?.value ?? '', through: statDate ?? '', fund: focusCode }
  const history = useQuery({
    ...channelQueries.history({ ...historyScope, span: trendSpan }),
    enabled: panel === 'board' && Boolean(channel && selectedBoard && statDate),
    placeholderData: (previous, query) => {
      const scope = query?.queryKey[2]
      if (scope?.channel === historyScope.channel && scope.board === historyScope.board
        && scope.through === historyScope.through && scope.fund === historyScope.fund) return previous
      return undefined
    },
  })
  const periods = history.data?.dates ?? []
  const boardRows = useMemo(() => (snapshots ?? []).filter(row =>
    row.channel === channel && row.boardCode === selectedBoard?.value
  ), [snapshots, channel, selectedBoard])
  const hasComparableRows = boardRows.some(row => row.delta !== 'unknown')
    || (droppedSnapshots ?? []).some(row => row.channel === channel && row.boardCode === selectedBoard?.value)
  const rows = focusCode ? boardRows.filter(row => row.fundCode === focusCode) : boardRows
  const ourCount = new Set(boardRows.flatMap(row => row.isUs && row.fundCode ? [row.fundCode] : [])).size
  const peerCount = new Set(boardRows.flatMap(row => row.isUs === false && row.fundCode ? [row.fundCode] : [])).size
  const focusName = focusCode ? (focusRow?.fundName ?? focusCode) : undefined
  const rising = rows.filter(row => row.delta === 'new' || row.delta === 'up')
    .sort((a, b) => Number(b.delta === 'new') - Number(a.delta === 'new') || a.rankNo - b.rankNo)
  const dropped = (boards.data?.dropped ?? []).filter(row =>
    row.channel === channel && row.boardCode === selectedBoard?.value && (!focusCode || row.fundCode === focusCode)
  )
  const falling = [...rows.filter(row => row.delta === 'down'), ...dropped]
    .sort((a, b) => Number(b.delta === 'dropped') - Number(a.delta === 'dropped')
      || (a.prevRank ?? a.rankNo) - (b.prevRank ?? b.rankNo))
  const dates = (panel === 'analysis' ? analyses.data : boards.data)?.availableDates ?? []


  return (
    <section className="flex flex-col gap-4 pb-12">
      <PageHeading
        title="渠道分析"
        meta={statDate ? `统计快照截至 ${statDate}` : '多平台榜单与页面位置动态监测'}
        actions={
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {focusCode && (
              <span className="flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/5 px-2 py-1 text-xs text-primary">
                <span className="max-w-44 truncate">只看 {focusName}</span>
                <button
                  type="button"
                  aria-label="清除基金筛选"
                  onClick={() => void navigate({ search: old => ({ ...old, fund: undefined }), resetScroll: false })}
                  className="transition-colors hover:text-foreground"
                >
                  <X className="size-3" aria-hidden />
                </button>
              </span>
            )}
            <FilterMenu
              label="数据日期"
              value={date ?? ''}
              defaultValue=""
              width={200}
              options={[{ value: '', label: '最新一期' }, ...dates.map(day => ({ value: day, label: day }))]}
              onChange={value =>
                void navigate({ search: old => ({ ...old, date: value || undefined }), resetScroll: false })
              }
            />
          </div>
        }
        tabs={<ViewTabs label="渠道分析视图" panelId="channel-view" value={panel} items={panels} onSelect={setPanel} className="border-b-0" />}
      />

      <ViewTabPanel id="channel-view" value={panel}>
      {panel === 'dynamics' ? (
        <ChannelDynamicsPanel key={[search.fund,search.channel,search.event].join('|')} initialFund={search.fund} initialChannel={search.channel} initialEvent={search.event} />
      ) : panel === 'analysis' ? (
        analyses.isError ? <ErrorRetry title="渠道分析" onRetry={() => void analyses.refetch()} />
          : !analyses.data ? <Skeleton className="h-44 w-full" />
            : !analyses.data.connected ? <EmptyBoard title="渠道分析" />
              : <AnalysisView matrix={analyses.data.matrix} statDate={analyses.data.statDate} our={analyses.data.ourFunds} peers={analyses.data.peerFunds} />
      ) : (
        <>
          {(channels.length > 0 || boardOptions.length > 1) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3">
            {channels.length === 1 && <PlatformIdentity name={channels[0]}/>}
            {channels.length > 1 && (
              <Segmented
                value={channel ?? ''}
                options={channels.map(item => ({ value: item, label: platformLabel(item), icon: <PlatformIcon name={item}/> }))}
                onChange={value => void navigate({ search: old => ({ ...old, channel: value, board: undefined }), resetScroll: false })}
              />
            )}
            {boardOptions.length > 1 && (
              <Segmented
                value={selectedBoard?.value ?? ''}
                options={boardOptions}
                onChange={value => void navigate({ search: old => ({ ...old, board: value }), resetScroll: false })}
              />
            )}
          </div>
          )}

          {boards.isError ? (
            <ErrorRetry title={board ?? '渠道榜单'} onRetry={() => void boards.refetch()} />
          ) : !boards.data ? (
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <TableRowsSkeleton rows={6}/><TableRowsSkeleton rows={3} columns={3}/>
            </div>
          ) : !boards.data.connected || !board ? (
            <EmptyBoard title={board ?? '渠道榜单'} />
          ) : (
            <>
              <div>
                <BoardMix our={ourCount} peers={peerCount} />
                <section aria-label="渠道榜单与变化" className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                  <section aria-label={board} className="min-w-0">
                    <DataTablePanel
                      title={board}
                      meta={`统计 ${boards.data.statDate ?? EMPTY} · 对比 ${boards.data.previousDate ?? EMPTY}`}
                      actions={(rising.length > 0 || falling.length > 0) && <a href="#board-changes" className={cn(dataTableLink, 'text-xs')}>查看名次变化</a>}
                    >
                    {rows.length === 0 ? (
                      <DataPlaceholder />
                    ) : (
                      <WindowedTable
                        aria-label={board}
                        data={rows as unknown as AstryxRow[]}
                        columns={boardColumns}
                        idKey={row => boardRowId(asBoard(row))}
                        density="compact"
                        dividers="rows"
                        hasHover
                        textOverflow="truncate"
                        className="min-w-[640px] text-sm"
                        style={{ minWidth: 640 }}
                        plugins={{ us: usRowPlugin }}
                      />
                    )}
                    </DataTablePanel>
                  </section>

                  <section id="board-changes" className="min-w-0 scroll-mt-20" aria-labelledby="changes-title">
                    <h3 id="changes-title" className="mb-2 text-sm font-medium">名次变化</h3>
                    {!hasComparableRows ? <DataPlaceholder title="暂无可比较的上期记录" /> : (
                      <section aria-label="渠道双向变化榜" className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
                        {[
                          { title: '新上榜与排名上升', rows: rising },
                          { title: '排名下降与移出榜单', rows: falling },
                        ].map(group => (
                          <DataTablePanel key={group.title} title={group.title}>
                            {group.rows.length > 0 ? (
                              <WindowedTable
                                aria-label={group.title}
                                data={group.rows as unknown as AstryxRow[]}
                                columns={changeColumns}
                                idKey={row => boardRowId(asBoard(row))}
                                density="compact"
                                dividers="rows"
                                hasHover
                                textOverflow="truncate"
                              />
                            ) : <DataPlaceholder title="本期暂无确认的变化" />}
                          </DataTablePanel>
                        ))}
                      </section>
                    )}
                  </section>
                </section>
                <section className="mt-4 rounded-2xl border border-border/75 bg-card p-4" aria-labelledby="board-history-title" aria-busy={history.isPlaceholderData}>
                  <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 id="board-history-title" className="text-sm font-medium">在榜记录</h3>
                    <Segmented
                      label="在榜记录区间"
                      value={trendSpan}
                      options={[7, 14, 30].map(value => ({ value, label: `${value} 天` }))}
                      onChange={trend => void navigate({ search: old => ({ ...old, trend }), replace: true, resetScroll: false })}
                    />
                  </header>
                  {history.isError ? (
                    <ErrorRetry title="在榜记录" onRetry={() => void history.refetch()} />
                  ) : !statDate ? <DataPlaceholder title="暂无可用统计日期"/> : history.isPending ? <Skeleton className="h-24 w-full" /> : history.data.funds.length > 0 ? (
                    <>
                      <p className="mb-2 text-xs text-muted-foreground">已采集 {periods.length} 期{history.data.funds.length === 20 ? ' · 显示最多 20 只' : ''}{history.isPlaceholderData && ' · 更新中'}</p>
                      <RankHeatmap
                        periods={periods}
                        rows={history.data.funds.map(fund => ({
                          id: fund.code, name: fund.name,
                          days: periods.map(period => ({ period, rank: fund.ranks[period] ?? null })),
                        }))}
                      />
                    </>
                  ) : <DataPlaceholder title="该区间暂无已采集的在榜记录" />}
                </section>
              </div>
            </>
          )}
        </>
      )}
        {panel === 'board' && shelves.isError && <ErrorRetry title="渠道页面位置" onRetry={() => void shelves.refetch()} />}
        {panel === 'board' && shelves.data && shelves.data.length > 0 && <ChannelShelves rows={shelves.data} />}
      </ViewTabPanel>
    </section>
  )
}

/**
 * 渠道分析：回答「我们在哪些渠道、哪些榜单有位置」。
 *
 * 与「榜单」页的分工：榜单页看某一个渠道的某一天，渠道分析看全渠道的结构——
 * 哪个平台本司覆盖最弱、哪个榜单竞品最集中。数字全部来自 /channels/analyses。
 */
function ChannelShelves({ rows }: { rows: Shelf[] }) {
  return (
    <section className="mt-6">
      <DataTablePanel title="渠道页面位置" meta={`数据日期 ${rows[0].date} · ${rows.length} 条`}>
        <ol className="grid gap-x-6 divide-y divide-border px-4 text-xs md:grid-cols-2">
          {rows.map((row, index) => (
            <li key={`${row.channel}-${row.pageCode}-${index}`} className="flex items-center justify-between gap-2 py-2.5">
              {row.fundCode ? (
                <DetailLink to="/fund/$code" params={{ code: row.fundCode }} className={dataTableLink}>
                  {row.fundName ?? row.fundCode}
                </DetailLink>
              ) : <strong className="font-medium">{row.fundName ?? EMPTY}</strong>}
              <small className="text-right text-muted-foreground">{row.pageName ?? row.pageCode}{row.blockName ? ` · ${row.blockName}` : ''} · 第 {row.slotNo} 位</small>
            </li>
          ))}
        </ol>
      </DataTablePanel>
    </section>
  )
}

function BoardMix({ our, peers }: { our: number; peers: number }) {
  if (our + peers === 0) return null
  return (
    <section className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground" aria-label="在榜构成">
      <p>本公司 {our} 只 · 同业 {peers} 只</p>
      <DistributionBar className="w-full max-w-26"
        label={`本公司与同业在榜构成：本公司 ${our} 只、同业 ${peers} 只`}
        formatValue={value => `${value} 只`}
        segments={[
          { title: '本公司', value: our, color: 'var(--trend-area-line)' },
          { title: '同业', value: peers, color: 'var(--muted-foreground)' },
        ].filter(segment => segment.value > 0)}
      />
    </section>
  )
}

function AnalysisView({ matrix, statDate, our, peers }: { matrix: ChannelMatrix[]; statDate: string | null; our: number; peers: number }) {
  /** 各渠道榜单结构一致时取第一条即可；不做这个假设就按出现顺序取并集 */
  const boardCols = useMemo(() => {
    const seen = new Set<string>()
    const list: { key: string; label: string }[] = []
    for (const row of matrix) {
      for (const cell of row.cells) {
        const key = cell.boardCode ?? cell.board ?? ''
        if (!key || seen.has(key)) continue
        seen.add(key)
        list.push({ key, label: cell.board ?? key })
      }
    }
    return list
  }, [matrix])

  const columns = useMemo<TableColumn<AstryxRow>[]>(() => {
    const list: TableColumn<AstryxRow>[] = [
      {
        key: 'channel',
        header: '渠道',
        width: pixel(160),
        renderCell: row => {
          const item = row as unknown as ChannelMatrix
          return (
            <Link
              to="/channels"
              search={old => ({ ...old, channel: item.channel ?? undefined, view: undefined })}
              className="font-medium transition-colors hover:text-primary"
            >
              {item.channel ? <PlatformIdentity name={item.channel}/> : EMPTY}
            </Link>
          )
        },
      },
    ]
    for (const col of boardCols) {
      list.push({
        key: col.key,
        header: col.label,
        align: 'end',
        width: pixel(128),
        renderCell: row => {
          const item = row as unknown as ChannelMatrix
          const cell = item.cells.find(entry => (entry.boardCode ?? entry.board) === col.key)
          if (!cell) return <span className="text-muted-foreground">{EMPTY}</span>
          return (
            <ValueCell
              value={<Link to="/channels" search={{channel:item.channel ?? undefined, board:cell.boardCode ?? undefined,date:statDate ?? undefined}}
                aria-label={`查看${cell.board ?? col.label}当期记录，本公司${cell.our}个，已观察${cell.observed}个`}
                className="text-primary hover:underline">{cell.our} / {cell.observed}</Link>}
              note={[`来源全榜 ${cell.total} 位`, cell.bestRank != null && `最好第 ${cell.bestRank} 名`,
                cell.ourNew != null ? `新上榜 ${cell.ourNew} · 移出榜单 ${cell.ourDropped}`
                  : cell.top20New != null ? `进入前20：${cell.top20New} · 离开：${cell.top20Dropped}` : '缺少可比较的上期记录'].filter(Boolean).join(' · ')}
            />
          )
        },
      })
    }
    list.push({
      key: 'total',
      header: '合计',
      align: 'end',
      width: pixel(80),
      renderCell: row => {
        const item = row as unknown as ChannelMatrix
        return <span className="font-medium tabular">{item.cells.reduce((sum, cell) => sum + cell.our, 0)}</span>
      },
    })
    return list
  }, [boardCols,statDate])

  if (matrix.length === 0) {
    return <EmptyBoard title="渠道 × 榜单" />
  }

  return (
    <div className="pb-14">
      <BoardMix our={our} peers={peers} />
      <DataTablePanel
        title="渠道 × 榜单"
        meta={statDate ? `统计日期 ${statDate}` : undefined}
        info="上行是本公司在榜数与榜单总数，下行是本公司最好名次。"
      >
        <WindowedTable
          aria-label="渠道 × 榜单"
          data={matrix as unknown as AstryxRow[]}
          columns={columns}
          idKey={row => String((row as unknown as ChannelMatrix).channel ?? EMPTY)}
          density="compact"
          dividers="rows"
          hasHover
          textOverflow="truncate"
          className="sticky-first min-w-[940px] text-sm"
          style={{ minWidth: 940 }}
        />
      </DataTablePanel>
    </div>
  )
}
