import { EMPTY } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { pixel, proportional, useTableSortable, type TableColumn, type TableSortState } from '@/components/ui/data-table'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { PlatformIdentity } from '@/components/platform-icon'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, PageHeading, dataTableLink } from '@/components/layout/data-page'
import { AddToCompare } from '@/components/compare-dock'
import { FavoriteButton } from '@/components/favorite-button'
import { FundCell } from '@/components/entity-cell'
import { marketCompanyList } from '@/components/layout/breadcrumbs'
import { Building2, Layers } from 'lucide-react'
import { MetricCard, MetricStrip } from '@/components/metric-strip'
import { Skeleton } from '@/components/page-skeleton'
import { CompanyHoldingCharts } from '@/components/holding-charts'
import { SubjectMentions } from '@/components/sentiment-records'
import { productQueries } from '@/lib/product-api'
import { peerApi, peerKeys, type RankRow } from '@/lib/peer-api'
import { channelQueries, type BoardRow } from '@/lib/channel-api'
import { contentApi, contentKeys } from '@/lib/content-api'
import { useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>
const COMPANY_VIEWS = [
  { value: 'funds', label: '旗下基金' },
  { value: 'boards', label: '渠道榜单' },
  { value: 'content', label: '内容传播' },
] as const

function asRank(row: AstryxRow) {
  return row as unknown as RankRow
}

/**
 * 旗下基金在面板里滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll。
 */
/** 后端金额可能以字符串下发，统一转数字 */


/**
 * 公司这一级：这家公司下面发生了什么。
 * 全部读同业域后端；同业的申购流水与达人持仓属于对方内部信息，后端不提供，相关卡片已砍。
 */
export function Company() {
  const params = useParams({ strict: false }) as { owner?: string }
  const search = useSearch({ from: '/_authenticated/company/$owner' })
  const navigate = useNavigate({ from: '/company/$owner' })
  const owner = params.owner ?? ''
  const view = search.view ?? 'funds'

  /** owner 为空时不发请求 */
  const company = useQuery({
    queryKey: peerKeys.company(owner),
    queryFn: ({ signal }) => peerApi.company(owner, signal),
    enabled: owner !== '',
  })
  const holdingSummary = useQuery({ ...productQueries.holdingsSummary(owner), enabled: view === 'funds' && Boolean(company.data) })

  const products = useMemo(() => company.data?.funds ?? [], [company.data])

  /** 渠道榜单按基金代码关联到这家公司（榜单接口不支持按公司过滤） */
  const codes = useMemo(() => new Set(products.map(item => item.code)), [products])
  const boards = useQuery({
    ...channelQueries.boards({ date: search.boardDate, channel: search.channel }),
    enabled: owner !== '' && codes.size > 0,
  })
  const boardHitRows = useMemo(
    () =>
      (boards.data?.rows ?? []).filter(
        (row): row is BoardRow & { fundCode: string } => row.fundCode !== null && codes.has(row.fundCode),
      ),
    [boards.data, codes],
  )
  const boardNames = useMemo(() => [...new Set(boardHitRows.map(row => row.boardName ?? row.boardCode ?? ''))], [boardHitRows])
  const newFunds = useMemo(() => {
    const groups = new Map<string, { code: string; name: string; boards: BoardRow[] }>()
    for (const row of boardHitRows) {
      if (row.delta !== 'new') continue
      const group = groups.get(row.fundCode) ?? { code: row.fundCode, name: row.fundName ?? row.fundCode, boards: [] }
      group.boards.push(row)
      groups.set(row.fundCode, group)
    }
    return [...groups.values()]
  }, [boardHitRows])
  const boardRows = useMemo(() => {
    const map = new Map<string, BoardRow[]>()
    for (const row of boardHitRows) {
      const key = row.channel ?? EMPTY
      const list = map.get(key) ?? []
      list.push(row)
      map.set(key, list)
    }
    return [...map.entries()]
      .map(([channel, list]) => ({
        channel,
        onBoard: list.length,
        newToday: list.filter(row => row.delta === 'new').length,
        movedDown: list.filter(row => row.delta === 'down').length,
        best: list.reduce<number | null>((min, row) => (min === null || row.rankNo < min ? row.rankNo : min), null),
        boards: new Set(list.map(row => row.boardName ?? row.boardCode ?? '')),
      }))
      .sort((a, b) => b.onBoard - a.onBoard)
  }, [boardHitRows])
  const boardTotal = boardRows.reduce((sum, row) => sum + row.onBoard, 0)
  const bestOfAll = boardRows.reduce<number | null>(
    (best, row) => (row.best === null ? best : best === null ? row.best : Math.min(best, row.best)),
    null,
  )

  const exposures = useQuery({
    queryKey: contentKeys.exposures({ kind: 'company', owner }),
    queryFn: ({ signal }) => contentApi.exposures({ kind: 'company', owner }, signal),
    enabled: view === 'content' && owner !== '',
  })
  const content = exposures.data?.companies.find(item => item.owner === owner)

  const postFilter = {kind:'fund'}
  const postQuery = useQuery({ queryKey:contentKeys.exposures(postFilter), queryFn:({signal})=>contentApi.exposures(postFilter,signal), enabled:view==='funds' })
  const byPosts = useMemo(() => new Map(postQuery.data?.funds.map(f => [f.fundCode,f])),[postQuery.data])
  const byCode = useMemo(() => {
    const grouped = new Map<string,BoardRow[]>()
    for (const r of boardHitRows) { const list = grouped.get(r.fundCode) ?? []; list.push(r); grouped.set(r.fundCode,list) }
    return grouped
  },[boardHitRows])
  const fundAccessors = {
    seats: (item: RankRow) => byCode.get(item.code)?.length,
    posts: (item: RankRow) => byPosts.get(item.code)?.posts,
  }
  const { rows: sorted, sort: fundSort } = useSort(products, fundAccessors, { key: 'seats', dir: 'desc' }, {
    value: search.sort,
    onChange: sort => void navigate({ search: old => ({ ...old, sort }), state: true, replace: true, resetScroll: false }),
  })
  /**
   * 表头交互交给 useTableSortable，行序仍由 useSort 按 URL sort 排。
   * 插件点新列会先写 asc；这里改回 desc，与原来的 SortTh 一致。search 仍只写 sort。
   */
  const sortPlugin = useTableSortable({
    sort: fundSort ? [{ sortKey: fundSort.key, direction: fundSort.dir === 'asc' ? 'ascending' : 'descending' }] : [],
    allowUnsortedState: false,
    onSortChange: (next: TableSortState) => {
      const first = next[0]
      if (!first || (first.sortKey !== 'seats' && first.sortKey !== 'posts')) return
      const dir = fundSort?.key === first.sortKey ? (first.direction === 'ascending' ? 'asc' : 'desc') : 'desc'
      void navigate({ search: old => ({ ...old, sort: `${first.sortKey}:${dir}` }), state: true, replace: true, resetScroll: false })
    },
  })

  const fundColumns = useMemo<TableColumn<AstryxRow>[]>(
    () => [
      {
        key: 'fund',
        header: '基金',
        width: proportional(1, { minWidth: 240 }),
        renderCell: row => {
          const item = asRank(row)
          return <FundCell code={item.code} company={owner} name={item.name ?? item.code} secondary={item.code} />
        },
      },
      { key:'seats', header:'已观察榜位', align:'end',width:pixel(150),sortable:true,
        renderCell: raw => { const r = byCode.get(asRank(raw).code)?.[0]; return r ? <Link className={dataTableLink} to="/channels" search={{channel:r.channel ?? undefined,fund:r.fundCode ?? undefined,date:boards.data?.statDate ?? undefined}}>{byCode.get(asRank(raw).code)?.length} 个</Link> : EMPTY } },
      { key:'posts', header:'蚂蚁关联帖子 · 30天', align:'end',width:pixel(180),sortable:true,
        renderCell: raw => { const code = asRank(raw).code; const posts = byPosts.get(code)?.posts; return posts == null ? EMPTY : <Link className={dataTableLink} to="/fund/$code" params={{code}} hash="channel-evidence">{posts} 篇</Link> } },
      { key:'reads', header:'关联帖子阅读量',align:'end',width:pixel(160),
        renderCell: raw => { const code = asRank(raw).code; const reads = byPosts.get(code)?.reads; return reads == null ? EMPTY : <Link className={dataTableLink} to="/fund/$code" params={{code}} hash="channel-evidence">{reads.toLocaleString('zh-CN')}</Link> } },
    ],[owner,byCode,byPosts,boards.data?.statDate],
  )
  const boardColumns = useMemo<TableColumn<AstryxRow>[]>(
    () => [
      {
        key: 'channel',
        header: '渠道',
        width: proportional(1, { minWidth: 120 }),
        renderCell: row => (
          <Link
            to="/channels"
            search={{ channel: row.channel === EMPTY ? undefined : String(row.channel) }}
            className="transition-colors hover:text-primary"
          >
            {row.channel === EMPTY ? EMPTY : <PlatformIdentity name={String(row.channel)}/>}
          </Link>
        ),
      },
      {
        key: 'onBoard',
        header: '在榜',
        align: 'end',
        width: pixel(88),
        renderCell: row => <span className="tabular">{String(row.onBoard)}</span>,
      },
      {
        key: 'newToday',
        header: '今日新上',
        align: 'end',
        width: pixel(88),
        renderCell: row => (
          <span className={cn('tabular', Number(row.newToday) > 0 && 'text-positive')}>
            {Number(row.newToday) > 0 ? `+${row.newToday}` : EMPTY}
          </span>
        ),
      },
      {
        key: 'movedDown',
        header: '名次下降',
        align: 'end',
        width: pixel(88),
        renderCell: row => (
          <span className={cn('tabular', Number(row.movedDown) > 0 && 'text-negative')}>
            {Number(row.movedDown) > 0 ? `−${row.movedDown}` : EMPTY}
          </span>
        ),
      },
      {
        key: 'best',
        header: '最好名次',
        align: 'end',
        width: pixel(96),
        renderCell: row => <span className="tabular">{row.best == null ? EMPTY : `第 ${row.best} 名`}</span>,
      },
      {
        key: 'boards',
        header: '命中榜单',
        align: 'end',
        width: pixel(164),
        renderCell: row => {
          const hit = row.boards as Set<string>
          return (
            <span className="flex items-center justify-end gap-1">
              {boardNames.map(name => (
                <span key={name} title={name} className={cn('h-1.5 w-6 rounded-full', hit.has(name) ? 'bg-primary/70' : 'bg-muted')} />
              ))}
            </span>
          )
        },
      },
    ],
    [boardNames],
  )

  const profile = company.data
  const isUs = profile?.isUs ?? false
  const shellNav = owner === '' || company.status === 'error' ? '/peers' : '/peers'
  const shellTitle = profile?.owner ?? (owner || undefined)

  return (
    <PageContent nav={shellNav} title={shellTitle} parents={marketCompanyList}>
      {owner === '' ? (
        <DataPlaceholder />
      ) : company.status === 'pending' ? (
        <>
          <PageHeading title={owner} />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </>
      ) : company.status === 'error' ? (
        <PanelFeedback title="基金公司资料加载失败" onRetry={() => void company.refetch()}/>
      ) : !profile ? (
        <>
          <DataPlaceholder />
        </>
      ) : (
        <>
          <PageHeading
            detail
            title={<FundCompanyIdentity name={profile.owner}/>}
            meta={<span className="tabular">{isUs ? '本公司' : '同业'}</span>}
            actions={
              <div className="flex items-center gap-2">
                <AddToCompare kind="company" id={profile.owner} name={profile.owner} sub={isUs ? '本公司' : '同业'} />
                <span className="grid h-7 w-8 place-items-center rounded-sm border border-border">
                  <FavoriteButton kind="company" id={profile.owner} name={profile.owner} sub={isUs ? '本公司' : '同业'} size="md" />
                </span>
              </div>
            }
          />

          <MetricStrip columns={2}>
            <MetricCard
              icon={<Layers />}
              label="已收录基金"
              value={`${products.length} 只`}
              note={profile.anchorDate ? `数据日期 ${profile.anchorDate}` : undefined}
            />
            <MetricCard
              icon={<Building2 />}
              label="已观察在榜份额"
              value={boards.data?.connected ? byCode.size + ' 个' : EMPTY}
              note={boards.data?.statDate ?? undefined}
            />
          </MetricStrip>

          <ViewTabs
            value={view}
            items={COMPANY_VIEWS}
            label="基金公司视图"
            panelId="company-view"
            className="mt-4"
            onSelect={next => void navigate({
              search: old => ({ ...old, view: next === 'funds' ? undefined : next }),
              state: true,
              replace: true,
              resetScroll: false,
            })}
          />

          <ViewTabPanel id="company-view" value={view} className="min-w-0">
          {view === 'funds' && <section className="space-y-4 py-4">
            <DataTablePanel title="旗下基金" meta={`${products.length} 只`}>
              {products.length === 0 ? (
                <DataPlaceholder />
              ) : (
                <WindowedTable
                  aria-label="旗下基金"
                  data={sorted as unknown as AstryxRow[]}
                  columns={fundColumns}
                  idKey="code"
                  density="compact"
                  dividers="rows"
                  hasHover
                  textOverflow="truncate"
                  className="min-w-[720px] text-sm"
                  style={{ minWidth: 720 }}
                  plugins={{ sort: sortPlugin }}
                />
              )}
            </DataTablePanel>
            {holdingSummary.data?.date && <CompanyHoldingCharts summary={holdingSummary.data} />}
          </section>}

          {view === 'boards' && <section className="space-y-4 py-4">
            {search.boardChange === 'new' && boards.data && (
              <DataTablePanel title="新上榜基金"
                meta={`${boards.data.statDate ?? EMPTY} 对比 ${boards.data.previousDate ?? EMPTY} · ${newFunds.length} 只`}>
                {newFunds.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {newFunds.map(item => (
                      <li key={item.code} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2">
                        <FundCell code={item.code} company={owner} name={item.name} secondary={item.code} />
                        <div className="flex flex-wrap gap-2">
                          {item.boards.map(row => (
                            <Link key={`${row.channel}-${row.boardCode}`} to="/channels" search={{
                              channel: row.channel ?? undefined, board: row.boardCode ?? undefined,
                              date: boards.data.statDate ?? undefined, fund: item.code,
                            }} className={dataTableLink}>{row.boardName ?? row.boardCode ?? '榜单'} · 第 {row.rankNo} 名</Link>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <DataPlaceholder title="该观察日暂无确认新上榜的基金" />}
              </DataTablePanel>
            )}
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-medium">榜单表现</h2>
              {boards.data?.connected && <span className="text-xs text-ink-secondary tabular">
                {boards.data.statDate} · {boardTotal} 个榜位{bestOfAll === null ? '' : ` · 最好第 ${bestOfAll} 名`}
              </span>}
            </div>
            {boards.isPending ? (
              <div className="space-y-2.5 py-2" aria-busy="true" aria-live="polite">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-full" style={{ opacity: 1 - index * 0.15 }} />
                ))}
              </div>
            ) : boards.isError ? (
              <PanelFeedback title="渠道榜单加载失败" onRetry={() => void boards.refetch()} />
            ) : boards.data?.connected === false || boardRows.length === 0 ? (
              <DataPlaceholder title={boards.data?.connected === false ? '该观察日暂无渠道快照' : '当前范围内暂无上榜基金'}/>
            ) : (
              <WindowedTable
                aria-label="榜单表现"
                data={boardRows as unknown as AstryxRow[]}
                columns={boardColumns}
                idKey="channel"
                density="compact"
                dividers="rows"
                textOverflow="truncate"
                className="text-xs"
              />
            )}
            {boards.data?.connected && boards.data.rows.length > 0 && (
              <CompanyBoardMatrix rows={boards.data.rows} codes={codes} date={boards.data.statDate} />
            )}
          </section>}

          {view === 'content' && <section className="grid gap-5 py-4 lg:grid-cols-2">
            <DataTablePanel title="蚂蚁财富内容传播" meta="近 30 天">
              {exposures.isPending ? (
                <div className="space-y-2.5 p-4" aria-busy="true" aria-live="polite">
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : exposures.isError ? (
                <PanelFeedback title="内容数据加载失败" onRetry={() => void exposures.refetch()} />
              ) : content ? (
                <div className="p-4">
                  <div className="grid grid-cols-3 gap-3">
                    {([
                      ['内容篇数', content.posts === null ? EMPTY : content.posts.toLocaleString('zh-CN'), '篇'],
                      ['阅读量', content.reads === null ? EMPTY : content.reads.toLocaleString('zh-CN'), '次'],
                      ['互动量', content.interactions === null ? EMPTY : content.interactions.toLocaleString('zh-CN'), '次'],
                    ] as const).map(([label, value, unit]) => (
                      <div key={label} className="rounded-md border border-border/70 px-3 py-2">
                        <div className="text-xs text-muted-foreground">{label}</div>
                        <div className="mt-1 text-base font-semibold tabular">
                          {value}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">{unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {content.platforms.length > 0 || content.topCreators.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
                      {content.platforms.length > 0 ? <span className="inline-flex flex-wrap gap-2">{content.platforms.map(name => <PlatformIdentity key={name} name={name}/>)}</span> : null}
                      {content.topCreators.length > 0 ? <span>主要达人 · {content.topCreators.join(' / ')}</span> : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <DataPlaceholder title={exposures.data?.note ?? '暂无关联的蚂蚁财富内容'} />
              )}
            </DataTablePanel>

            <SubjectMentions company={owner} />
          </section>}
          </ViewTabPanel>
        </>
      )}
    </PageContent>
  )
}

function CompanyBoardMatrix({ rows, codes, date }: { rows: BoardRow[]; codes: Set<string>; date: string | null }) {
  const channels = new Set<string>()
  const boards = new Map<string, { name: string; cells: Map<string, { funds: Set<string>; best: number | null }> }>()
  for (const row of rows) {
    if (!row.channel || !row.boardCode) continue
    channels.add(row.channel)
    const board = boards.get(row.boardCode) ?? { name: row.boardName ?? row.boardCode, cells: new Map() }
    const cell = board.cells.get(row.channel) ?? { funds: new Set<string>(), best: null }
    if (row.fundCode && codes.has(row.fundCode)) {
      cell.funds.add(row.fundCode)
      if (row.rankNo > 0) cell.best = Math.min(cell.best ?? row.rankNo, row.rankNo)
    }
    board.cells.set(row.channel, cell)
    boards.set(row.boardCode, board)
  }
  if (!boards.size) return null

  return (
    <section className="pb-5">
      <DataTablePanel title="渠道 × 榜单" meta={date ? `统计 ${date}` : undefined}>
        <table className="w-full table-fixed text-xs" aria-label="公司渠道榜单分布">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="px-4 py-2 text-left font-medium">榜单</th>
              {[...channels].map(channel => <th key={channel} scope="col" className="px-4 py-2 text-right font-medium"><PlatformIdentity name={channel}/></th>)}
            </tr>
          </thead>
          <tbody>
            {[...boards].map(([code, board]) => (
              <tr key={code} className="border-b border-border last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-medium">{board.name}</th>
                {[...channels].map(channel => {
                  const cell = board.cells.get(channel)
                  return (
                    <td key={channel} className={cn('px-4 py-2 text-right tabular', cell?.funds.size && 'bg-primary/8')}>
                      {cell ? (
                        <Link
                          to="/channels"
                          search={{ channel, board: code, date: date ?? undefined }}
                          className="text-primary hover:underline"
                        >
                          {cell.funds.size} 只{cell.best !== null && ` · 最好第 ${cell.best} 名`}
                        </Link>
                      ) : <small className="text-muted-foreground">{EMPTY}</small>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </DataTablePanel>
    </section>
  )
}
