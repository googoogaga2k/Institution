import { creatorDisplayName } from '@/lib/creator-labels'
import { EMPTY, tradeYuan } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { wan as formatWan } from '@/data/market'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  pixel,
  proportional,
  useTablePagination,
  useTableSortable,
  type TableColumn,
  type TableSortState,
} from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, PageHeading, dataTableLink } from '@/components/layout/data-page'
import { ArrowDownLeft, ArrowUpRight, ListChecks, TrendingUp } from 'lucide-react'
import { Count, MetricCard, MetricSpark, MetricStrip } from '@/components/metric-strip'
import { DetailLink, marketFundList } from '@/components/layout/breadcrumbs'
import { DataPlaceholder } from '@/components/data-state'
import { Segmented } from '@/components/segmented'
import { Skeleton } from '@/components/page-skeleton'
import { productQueries, type Amount as ApiAmount } from '@/lib/product-api'
import { exportCsv } from '@/lib/export-csv'
import { useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

type Direction = 'all' | 'buy' | 'sell'

const PAGE_SIZE = 50

const DIRECTION_OPTIONS: { value: Direction; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'buy', label: '买入' },
  { value: 'sell', label: '卖出' },
]

type OpRow = { platform: string | null; id: string; date: string | null; kolId: string | null; kolName: string | null; type: string | null; amount: number | null; buy: boolean }

function amountOf(value: ApiAmount | null | undefined): number | null {
  if (value == null) return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

function totalAmount(rows: OpRow[]): number | null {
  if (rows.length === 0 || rows.some(row => row.amount == null)) return null
  return rows.reduce((sum, row) => sum + Math.round((row.amount ?? 0) * 100), 0) / 100
}

/** 后端口径：buy/plan 计买入、sell 计卖出，pending 已在后端剔除 */
const isBuyType = (type: string | null) => type === 'buy' || type === 'plan'

/** Astryx 的 Table 行类型只能是 Record；业务字段在 renderCell 里再收回。 */
type AstryxRow = Record<string, unknown>

function asOp(row: AstryxRow) {
  return row as unknown as OpRow
}

/**
 * 面板要在内部纵向滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll，
 * 让首列吸附与「右边还有列」的提示继续生效。
 */
function typeLabel(type: string | null) {
  if (type === 'plan') return '定投'
  if (type === 'convert') return '转换'
  if (type === 'sell') return '卖出'
  if (type === 'buy') return '买入'
  return EMPTY
}

/**
 * 逐笔流水：金额唯一能追到底的地方。
 * 由后端确定查询日期和已确认口径，表格与导出共用同一组流水。
 */
export function FundOps() {
  const params = useParams({ strict: false }) as { code?: string }
  const search = useSearch({ from: '/_authenticated/fund/$code/ops' })
  const navigate = useNavigate({ from: '/fund/$code/ops' })

  const code = params.code ?? ''
  const range = { from: search.from, through: search.through }
  const direction: Direction = search.direction ?? 'all'
  const page = search.page ?? 0
  const updateFilters = (patch: Partial<typeof search>) => {
    void navigate({ search: old => ({ ...old, page: undefined, ...patch }), state: true, replace: true, resetScroll: false })
  }

  const ops = useQuery(productQueries.activity(code, range))

  const fundName = ops.data?.dossier.name ?? code
  const windowText = ops.data?.from && ops.data.through ? `${ops.data.from} 至 ${ops.data.through}` : ''

  const rows = useMemo<OpRow[]>(
    () =>
      (ops.data?.rows ?? []).map((op, index) => ({
        id: `${op.date ?? ''}-${op.kolId ?? ''}-${index}`,
        date: op.date,
        kolId: op.kolId,
        kolName: op.kolName,
        type: op.type,
        amount: amountOf(op.amount),
        platform: op.platform,
        buy: isBuyType(op.type),
      })),
    [ops.data],
  )

  const filtered = useMemo(
    () => (direction === 'all' ? rows : rows.filter(row => row.buy === (direction === 'buy'))),
    [rows, direction],
  )

  const { rows: sortedRows, sort } = useSort(
    filtered,
    {
      day: (row: OpRow) => row.date ?? '',
      amount: (row: OpRow) => (row.buy ? 1 : -1) * (row.amount ?? 0),
    },
    { key: 'day', dir: 'desc' },
    { value: search.sort, onChange: sort => updateFilters({ sort }) },
  )

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const pageRows = sortedRows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

  /**
   * 表头交互交给 useTableSortable，行序仍由 useSort 按 URL sort 排。
   * 点新列先降序，与替换前的 SortTh 一致；URL 仍是 key:dir，page 一并归零。
   */
  const sortPlugin = useTableSortable({
    sort: sort ? [{ sortKey: sort.key, direction: sort.dir === 'asc' ? 'ascending' : 'descending' }] : [],
    allowUnsortedState: false,
    onSortChange: (next: TableSortState) => {
      const first = next[0]
      if (!first || (first.sortKey !== 'day' && first.sortKey !== 'amount')) return
      const dir = sort?.key === first.sortKey ? (first.direction === 'ascending' ? 'asc' : 'desc') : 'desc'
      updateFilters({ sort: `${first.sortKey}:${dir}` })
    },
  })

  /** URL 的 page 从 0 起（缺省即第一页），分页插件要求 1 起 */
  const paginationPlugin = useTablePagination({
    page: current + 1,
    onPageChange: next => updateFilters({ page: next - 1 || undefined }),
    totalItems: sortedRows.length,
    pageSize: PAGE_SIZE,
    align: 'end',
  })

  const columns = useMemo<TableColumn<AstryxRow>[]>(
    () => [
      {
        key: 'day',
        header: '日期',
        width: pixel(110),
        sortable: true,
        renderCell: row => (
          <span className="tabular text-muted-foreground">{asOp(row).date ? asOp(row).date!.slice(5) : EMPTY}</span>
        ),
      },
      {
        key: 'kol',
        header: '达人',
        width: pixel(210),
        renderCell: row => {
          const { kolId, kolName } = asOp(row)
          return kolId ? (
            <DetailLink to="/creators/$creatorId" params={{ creatorId: kolId }} search={{ product: code }} className={dataTableLink}>
              {creatorDisplayName(kolName, kolId)}
            </DetailLink>
          ) : (
            <span className="text-muted-foreground">{EMPTY}</span>
          )
        },
      },
      {
        key: 'type',
        header: '类型',
        width: proportional(1, { minWidth: 120 }),
        renderCell: row => <span className="text-muted-foreground">{typeLabel(asOp(row).type)}</span>,
      },
      {
        key: 'amount',
        header: '金额',
        align: 'end',
        width: pixel(140),
        sortable: true,
        renderCell: row => {
          const item = asOp(row)
          return (
            <span className={cn('tabular', item.amount == null || item.amount === 0 ? 'text-muted-foreground' : item.buy ? 'text-positive' : 'text-negative')}>
              {tradeYuan(item.amount == null ? null : (item.buy ? 1 : -1) * item.amount, true)}
            </span>
          )
        },
      },
    ],
    [code],
  )

  const buyRows = rows.filter(row => row.buy)
  const sellRows = rows.filter(row => !row.buy)
  const amountCoverage = rows.filter(row => row.amount != null).length + '/' + rows.length
  const buyAmount = totalAmount(buyRows)
  const sellAmount = totalAmount(sellRows)
  const netSum = rows.length > 0 && (!buyRows.length || buyAmount != null) && (!sellRows.length || sellAmount != null)
    ? (Math.round((buyAmount ?? 0) * 100) - Math.round((sellAmount ?? 0) * 100)) / 100 : null
  const directionTotals = new Map<string, { buy: OpRow[]; sell: OpRow[] }>()
  for (const row of rows) {
    if (!row.date) continue
    const day = directionTotals.get(row.date) ?? { buy: [], sell: [] }
    day[row.buy ? 'buy' : 'sell'].push(row)
    directionTotals.set(row.date, day)
  }
  const trendDates = (ops.data?.series ?? []).map(point => point.date)
  const buyTrend = (ops.data?.series ?? []).map(point => totalAmount(directionTotals.get(point.date)?.buy ?? []))
  const sellTrend = (ops.data?.series ?? []).map(point => totalAmount(directionTotals.get(point.date)?.sell ?? []))

  const parentPage = code ? { label: fundName, href: '/fund/' + code } : undefined

  return (
    <PageContent nav="/peers" title="达人操作明细" parents={marketFundList} parentPage={parentPage}>
      {ops.isLoading ? (
        <>
          <PageHeading title="达人操作明细" />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        </>
      ) : ops.isError ? (
        <div className="py-16 text-center">
          <p className="text-xs text-muted-foreground">
            操作明细加载失败：{ops.error instanceof Error ? ops.error.message : '请稍后重试'}
          </p>
          <Button label="重试" variant="secondary" size="sm" className="mt-3" onClick={() => void ops.refetch()} />
        </div>
      ) : (
        <>

          <PageHeading title="达人操作明细" detail meta={
            <span className="tabular">
              {[ops.data?.dossier.company, code, windowText, `金额已披露 ${amountCoverage} 笔`].filter(Boolean).join(' · ')}
            </span>
          } actions={
            <Button
              label="导出明细"
              variant="secondary"
              size="sm"
              isDisabled={sortedRows.length === 0}
              onClick={() =>
                exportCsv(
                  `${fundName}-达人操作明细.csv`,
                  ['份额代码', '平台', '观察窗口', '日期', '达人', '方向', '类型', '金额(元)', '金额已披露/观察笔数'],
                  sortedRows.map(row => [
                    code, row.platform ?? '未披露', windowText, row.date ?? '',
                    creatorDisplayName(row.kolName, row.kolId),
                    row.buy ? '买入' : '卖出',
                    typeLabel(row.type),
                    row.amount ?? '', amountCoverage,
                  ]),
                )
              }
            />
          } />

          <MetricStrip columns={4}>
            <MetricCard
              icon={<ListChecks />}
              label="所列操作"
              value={<Count value={sortedRows.length} unit="笔" />}
              note={windowText}
            />
            <MetricCard
              icon={<ArrowDownLeft />}
              label="买入"
              value={tradeYuan(buyAmount)}
              note={`${buyRows.length} 笔`}
              extra={buyTrend.some(value => value !== null) && <MetricSpark data={buyTrend} dates={trendDates} label="逐日买入金额" formatValue={formatWan} />}
            />
            <MetricCard
              icon={<ArrowUpRight />}
              label="卖出"
              value={tradeYuan(sellAmount)}
              note={`${sellRows.length} 笔`}
              extra={sellTrend.some(value => value !== null) && <MetricSpark data={sellTrend} dates={trendDates} label="逐日卖出金额" formatValue={formatWan} />}
            />
            <MetricCard
              icon={<TrendingUp />}
              label="区间达人净买入"
              value={tradeYuan(netSum, true)}
              tone={netSum == null || netSum === 0 ? undefined : netSum > 0 ? 'text-positive' : 'text-negative'}
              extra={<MetricSpark
                data={(ops.data?.series ?? []).map(point => amountOf(point.net))}
                dates={trendDates}
                label="逐日达人净买入"
                formatValue={formatWan}
              />}
            />
          </MetricStrip>

          <section className="flex min-h-0 flex-1 flex-col pt-5 pb-6">
            <div className="flex flex-wrap items-center gap-3 pb-3">
              <Segmented value={direction} options={DIRECTION_OPTIONS} onChange={value => updateFilters({ direction: value === 'all' ? undefined : value })} />
            </div>

            <DataTablePanel fill title="操作记录">
              {sortedRows.length === 0 ? (
                <DataPlaceholder />
              ) : (
                <WindowedTable
                  aria-label="操作记录"
                  data={pageRows as unknown as AstryxRow[]}
                  columns={columns}
                  idKey="id"
                  density="compact"
                  dividers="rows"
                  hasHover
                  textOverflow="truncate"
                  className="sticky-first min-w-[720px] text-sm"
                  style={{ minWidth: 720 }}
                  plugins={{ sort: sortPlugin, pagination: paginationPlugin }}
                />
              )}
            </DataTablePanel>
          </section>
        </>
      )}
    </PageContent>
  )
}

