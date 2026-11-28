import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { pixel, proportional, useTablePagination, useTableSortable, type TableColumn, type TableSortState } from '@/components/ui/data-table'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ActiveFilters } from '@/components/active-filters'
import { Sparkline, ValueBar } from '@/components/charts'
import { FilterMenu } from '@/components/filter-menu'
import { DataPlaceholder } from '@/components/data-state'
import { DataTablePanel, dataTableLink, useColumnSettings } from '@/components/layout/data-page'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { WindowedTable } from '@/components/layout/windowed-table'
import { PriceChange } from '@/components/price-change'
import { Segmented } from '@/components/segmented'
import { Skeleton } from '@/components/page-skeleton'
import { EMPTY, num } from '@/lib/format'
import { peerApi, peerKeys, type DailyNavRow } from '@/lib/peer-api'

const DIRECTIONS = [
  { value: 'both', label: '双向榜' },
  { value: 'up', label: '涨幅榜' },
  { value: 'down', label: '跌幅榜' },
] as const
const SCOPES = [{ value: 'all', label: '全部收录' }, { value: 'own', label: '本公司基金' }] as const
type Row = Record<string, unknown>

function FundIdentity({ row }: { row: DailyNavRow }) {
  return (
    <div className="flex min-w-0 flex-col">
      <DetailLink
        to="/fund/$code"
        params={{ code: row.code }}
        hash="fund-performance"
        className="truncate rounded-sm text-sm font-medium hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
        title={row.name ?? row.code}
      >
        {row.name ?? row.code}
      </DetailLink>
      <span className="text-xs text-ink-secondary tabular">{row.code}</span>
    </div>
  )
}

export function MarketFundRank({ preview = false }: { preview?: boolean }) {
  const search = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const date = preview ? undefined : search.rankDate
  const category = preview ? undefined : search.rankCategory
  const self = preview ? undefined : search.rankOwn
  const direction = preview ? undefined : search.rankDirection
  const filters = { date, category, self, dir: direction, sort: direction ? search.rankSort : undefined, pageNum: direction ? search.rankPage : undefined }
  const query = useQuery({
    queryKey: peerKeys.dailyNav(filters),
    queryFn: ({ signal }) => peerApi.dailyNav(filters, signal),
  })
  const data = query.data
  const activeDate = data?.date ?? date ?? null
  const activeCategory = data?.category ?? category ?? ''
  const update = (patch: Partial<typeof search>) => void navigate({
    search: old => ({ ...old, rankPage: undefined, ...patch }),
    replace: true,
    resetScroll: false,
  })
  const [sortKey, order] = (search.rankSort ?? ('changePct:' + (direction === 'down' ? 'asc' : 'desc'))).split(':')
  const sortState: TableSortState = [{ sortKey, direction: order === 'asc' ? 'ascending' : 'descending' }]
  const colSettings = useColumnSettings('market-fund-rank')
  const sortPlugin = useTableSortable({
    sort: sortState,
    allowUnsortedState: false,
    onSortChange: ([next]) => {
      if (next) update({ rankSort: next.sortKey + ':' + (next.direction === 'ascending' ? 'asc' : 'desc') })
    },
  })

  const pagination = useTablePagination({
    page: data?.page ?? 1,
    pageSize: data?.pageSize ?? 20,
    totalItems: data?.total ?? 0,
    onPageChange: page => update({ rankPage: page === 1 ? undefined : page }),
    align: 'end',
  })

  const maxAbsMove = useMemo(() => {
    const list = data?.rows ?? []
    let max = 0
    for (const row of list) {
      const val = Math.abs(Number(row.changePct))
      if (Number.isFinite(val) && val > max) max = val
    }
    return max || 1
  }, [data?.rows])

  const rows = data?.rows ?? []

  if (query.isPending) return <Skeleton className={preview ? 'h-32 w-full' : 'mt-4 h-48 w-full'} aria-label="正在加载基金涨跌榜" />
  if (query.isError) return (
    <DataTablePanel title="基金涨跌榜">
      <div className="flex items-center gap-2 px-4 py-3">
        <span className="text-xs text-ink-secondary">基金涨跌榜加载失败</span>
        <Button label="重试" size="sm" variant="ghost" onClick={() => void query.refetch()} />
      </div>
    </DataTablePanel>
  )

  const columnOptions = [
    { key: 'code', label: '基金', locked: true },
    { key: 'owner', label: '基金公司' },
    { key: 'category', label: '基金类型' },
    { key: 'unitNav', label: '单位净值' },
    { key: 'changePct', label: '日涨跌幅', locked: true },
    { key: 'magnitude', label: '当日幅度' },
    { key: 'history', label: '近30日单位净值' },
    { key: 'source', label: '选题依据' },
  ] as const

  const allColumns: TableColumn<Row>[] = [
    { key: 'code', header: '基金', width: proportional(2, { minWidth: 210 }), renderCell: raw => <FundIdentity row={raw as unknown as DailyNavRow} /> },
    { key: 'owner', header: '基金公司', width: proportional(1, { minWidth: 140 }), renderCell: raw => {
      const owner = (raw as unknown as DailyNavRow).owner
      return owner ? <DetailLink to="/company/$owner" params={{ owner }} className={dataTableLink}>{owner}</DetailLink> : EMPTY
    } },
    { key: 'category', header: '基金类型', width: proportional(1, { minWidth: 108 }) },
    { key: 'unitNav', header: '单位净值', sortable: true, width: pixel(108), align: 'end', renderCell: raw => num(raw.unitNav == null ? null : Number(raw.unitNav), 4) },
    { key: 'changePct', header: '日涨跌幅', sortable: true, width: pixel(114), align: 'end', renderCell: raw => <PriceChange value={raw.changePct == null ? null : Number(raw.changePct)} className="tabular" /> },
    { key: 'magnitude', header: '当日幅度', width: pixel(108), renderCell: raw => {
      const val = Number((raw as unknown as DailyNavRow).changePct)
      if (!Number.isFinite(val)) return EMPTY
      return <ValueBar label="涨跌幅度占比" value={Math.abs(val)} max={maxAbsMove} color={val >= 0 ? 'var(--positive)' : 'var(--negative)'} />
    } },
    { key: 'history', header: '近30日单位净值', width: pixel(136), renderCell: raw => {
      const points = data?.history[String(raw.code)] ?? []
      if (points.length < 2) return <span className="text-xs text-ink-secondary">历史不足</span>
      return <Sparkline label={String(raw.name ?? raw.code) + '近30日单位净值，截至' + activeDate}
        data={points.map(point => Number(point.value))} labels={points.map(point => point.date)} formatValue={value => num(value, 4)} />
    } },
    { key:'source',header:'选题依据',width:pixel(104),renderCell:raw=>{
      const row = raw as unknown as DailyNavRow
      if (!activeDate) return EMPTY
      const citation = [activeDate+' 基金涨跌榜', row.name || row.code, row.code,
        row.changePct!=null && '日涨跌幅 '+row.changePct+'%', row.unitNav!=null && '单位净值 '+row.unitNav,
        new URL('/market?view=fundRank&rankDate='+encodeURIComponent(activeDate),window.location.origin).href].filter(Boolean).join(' · ')
      return <Link to="/account" search={{create:true,fund:row.code,marketCitation:citation}} className="text-xs text-foreground/72 transition-colors hover:text-primary hover:underline">引用到需求 ›</Link>
    }},
  ]
  const columns = allColumns.filter(col => !colSettings.hiddenKeys.has(col.key))
  const meta = activeDate ? [
    `净值日 ${activeDate}`,
    activeCategory && activeCategory !== 'all' ? activeCategory : undefined,
    `收录 ${num(data?.covered ?? 0, 0)} 只`,
  ].filter(Boolean).join(' · ') : undefined

  return (
    <section aria-label="基金涨跌榜" className={preview ? 'flex flex-col gap-3' : 'flex flex-col gap-3 py-4 [&_nav[aria-label]]:pe-16'}>
      {!preview && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="基金范围" value={self ? 'own' : 'all'} options={[...SCOPES]} onChange={value => update({ rankOwn: value === 'own' || undefined })} />
            <FilterMenu
              label="基金类型"
              value={activeCategory}
              options={[{ value: '', label: '自动选择' }, { value: 'all', label: '全部类型' }, ...(data?.categories ?? []).map(value => ({ value, label: value }))]}
              onChange={value => update({ rankCategory: value || undefined })}
            />
          </div>
          <ActiveFilters items={[
            ...(date ? [{ key: 'date', label: '净值日', value: date, onClear: () => update({ rankDate: undefined }) }] : []),
          ]} />
          <Segmented label="涨跌榜方向" value={direction ?? 'both'} options={[...DIRECTIONS]} onChange={value => update({ rankDirection: value === 'both' ? undefined : value, rankSort: undefined })} />
        </>
      )}
      {activeDate ? direction ? (
        <DataTablePanel
          title={direction === 'up' ? '涨幅榜' : '跌幅榜'}
          meta={meta}
          columnSettings={{ options: columnOptions, ...colSettings }}
        >
          {rows.length ? (
            <WindowedTable
              aria-label={direction === 'up' ? '基金涨幅榜' : '基金跌幅榜'}
              data={rows as unknown as Row[]}
              columns={columns}
              idKey="code"
              scrollId="market-fund-rank"
              density="compact"
              dividers="rows"
              textOverflow="truncate"
              hasHover
              className="sticky-first"
              plugins={{ pagination, sort: sortPlugin }}
            />
          ) : <DataPlaceholder title="该范围内暂无符合方向的基金" />}
        </DataTablePanel>
      ) : (
        <section className="grid gap-3 md:grid-cols-2">
          {(['up', 'down'] as const).map(value => {
            const up = value === 'up'
            const rows = up ? data?.gainers : data?.losers
            const title = up ? '基金涨幅居前' : '基金跌幅居前'
            return (
              <DataTablePanel
                key={value}
                title={title}
                meta={meta}
                actions={<Link
                  to="/market"
                  search={{ view: 'fundRank', rankDate: activeDate, rankDirection: value, rankCategory: activeCategory || undefined, rankOwn: self }}
                  aria-label={`查看全部${title}`}
                  className={dataTableLink}
                >查看全部</Link>}
              >
                {rows?.length ? (
                  <ul className="divide-y divide-border">
                    {rows.map(row => (
                      <li key={row.code} className="flex items-center justify-between gap-2 px-4 py-2">
                        <FundIdentity row={row} />
                        <PriceChange value={Number(row.changePct)} className="shrink-0 text-sm tabular" />
                      </li>
                    ))}
                  </ul>
                ) : <DataPlaceholder title="该范围内暂无符合方向的基金" />}
              </DataTablePanel>
            )
          })}
        </section>
      ) : (
        <DataTablePanel title="基金涨跌榜">
          <DataPlaceholder title="暂无已披露日涨跌数据" />
        </DataTablePanel>
      )}
    </section>
  )
}
