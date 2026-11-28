import { useCreatorPortraits } from '@/lib/creator-portraits'
import { PersonAvatar } from '@/components/person-avatar'
import { creatorDisplayName } from '@/lib/creator-labels'
import { EMPTY } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { pixel, proportional, useTableSortable, type TableColumn, type TableSortState } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, PageHeading, dataTableLink } from '@/components/layout/data-page'
import { DetailLink, marketFundList } from '@/components/layout/breadcrumbs'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ApiError } from '@/lib/api'
import { productQueries, type Amount as ApiAmount } from '@/lib/product-api'
import { exportCsv } from '@/lib/export-csv'
import { useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

type Group = 'buy' | 'sell' | 'hold'

const GROUP_LABEL: Record<Group, string> = { buy: '买入达人', sell: '卖出达人', hold: '持仓达人' }

/** 操作窗口：与基金详情同口径的 90 天 */

/** 金额单位元；统一折万展示 */
function wan(value: number | null) {
  if (value === null) return EMPTY
  const w = value / 1e4
  return `${Math.abs(w) >= 100 ? w.toFixed(0) : w.toFixed(2)} 万`
}

/** 后端 BigDecimal 下发字符串，统一归一化为数字 */
function num(value: ApiAmount | null): number | null {
  if (value === null || value === undefined) return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

type Row = { platforms: string[]; id: string; name: string | null; amount: number | null; ops: number; lastDay: string | null }

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>

function asRow(row: AstryxRow) {
  return row as unknown as Row
}

/**
 * 名单在面板里滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll。
 */
export function FundCreators() {
  const params = useParams({ strict: false }) as { code?: string; group?: string }
  const search = useSearch({ from: '/_authenticated/fund/$code/creators/$group' })
  const navigate = useNavigate({ from: '/fund/$code/creators/$group' })

  const code = params.code ?? ''
  const group = (['buy', 'sell', 'hold'].includes(params.group ?? '') ? params.group : 'buy') as Group

  const range = { from: search.from, through: search.through, holdings: group === 'hold' ? true : undefined }
  const activity = useQuery(productQueries.activity(code, range))
  const dossier = activity.data?.dossier

  const rows = useMemo<Row[]>(() => {
    const data = activity.data
    if (!data) return []
    if (group === 'hold') {
      return data.holdings
        .filter(row => row.kolId)
        .map(row => ({ id: row.kolId as string, name: row.kolName, amount: num(row.amount), platforms: row.platforms, ops: 0, lastDay: row.date }))

    }
    const byCreator = new Map<string, Row>()
    for (const op of data.rows) {
      const matches = group === 'buy' ? op.type === 'buy' || op.type === 'plan' : op.type === 'sell'
      if (!matches || !op.kolId) continue
      const current = byCreator.get(op.kolId)
      const amount = num(op.amount)
      if (current) {
        current.amount = current.amount === null || amount === null ? null : current.amount + amount
        current.ops += 1
        if (!current.platforms.includes(op.platform ?? '未披露')) current.platforms.push(op.platform ?? '未披露')
        if (op.date && (!current.lastDay || op.date > current.lastDay)) current.lastDay = op.date
      } else {
        byCreator.set(op.kolId, { id: op.kolId, name: op.kolName, amount, platforms:[op.platform ?? '未披露'], ops: 1, lastDay: op.date })
      }
    }
    return [...byCreator.values()]
  }, [activity.data, group])

  const portraits = useCreatorPortraits(rows.map(row => row.id))
  const { rows: sortedRows, sort } = useSort(
    rows,
    { name: (row: Row) => creatorDisplayName(row.name, row.id), amount: (row: Row) => row.amount },
    { key: 'amount', dir: 'desc' },
    {
      value: search.sort,
      onChange: next => void navigate({ search: old => ({ ...old, sort: next }), state: true, replace: true, resetScroll: false }),
    },
  )
  /**
   * 表头交互交给 useTableSortable，行序仍由 useSort 按 URL sort 排。
   * 插件点新列会先写 asc；这里改回 desc，与原来的 SortTh 一致，其余筛选参数不动。
   */
  const sortPlugin = useTableSortable({
    sort: sort ? [{ sortKey: sort.key, direction: sort.dir === 'asc' ? 'ascending' : 'descending' }] : [],
    allowUnsortedState: false,
    onSortChange: (next: TableSortState) => {
      const first = next[0]
      if (!first || (first.sortKey !== 'name' && first.sortKey !== 'amount')) return
      const dir = sort?.key === first.sortKey ? (first.direction === 'ascending' ? 'asc' : 'desc') : 'desc'
      void navigate({
        search: old => ({ ...old, sort: `${first.sortKey}:${dir}` }),
        state: true,
        replace: true,
        resetScroll: false,
      })
    },
  })
  const columns = useMemo<TableColumn<AstryxRow>[]>(() => {
    const list: TableColumn<AstryxRow>[] = [
      {
        key: 'name',
        header: '达人',
        width: pixel(260),
        sortable: true,
        renderCell: row => {
          const item = asRow(row)
          const name = creatorDisplayName(item.name, item.id)
          return (
            <DetailLink
              to="/creators/$creatorId"
              params={{ creatorId: item.id }}
              search={{ product: code, group, kind: group === 'hold' ? 'hold' : 'ops' }}
              className={cn(dataTableLink, 'inline-flex max-w-full items-center gap-2 font-medium')}
            >
              <PersonAvatar name={name} src={portraits[item.id]} />
              <span className="truncate">{name}</span>
            </DetailLink>
          )
        },
      },
      {
        key: 'amount',
        header: group === 'hold' ? '持仓市值' : '已确认金额',
        align: 'end',
        width: proportional(1, { minWidth: 120 }),
        sortable: true,
        renderCell: row => <span className="tabular">{wan(asRow(row).amount)}</span>,
      },
    ]
    if (group === 'hold') {
      list.push({
        key: 'lastDay',
        header: '观察日',
        align: 'end',
        width: pixel(120),
        renderCell: row => <span className="tabular text-muted-foreground">{asRow(row).lastDay ?? EMPTY}</span>,
      })
    } else {
      list.push(
        {
          key: 'ops',
          header: '笔数',
          align: 'end',
          width: pixel(88),
          renderCell: row => <span className="tabular text-muted-foreground">{asRow(row).ops} 笔</span>,
        },
        {
          key: 'lastDay',
          header: '最近操作',
          align: 'end',
          width: pixel(120),
          renderCell: row => <span className="tabular text-muted-foreground">{asRow(row).lastDay ?? EMPTY}</span>,
        },
      )
    }
    return list
  }, [code, group, portraits])
  const amountCoverage = rows.filter(row => row.amount != null).length + '/' + rows.length
  const totalAmount = rows.reduce<number | null>((sum, row) => sum === null || row.amount === null ? null : sum + row.amount, 0)

  const shellTitle = GROUP_LABEL[group]
  const parentPage = code ? { label: dossier?.name ?? code, href: '/fund/' + code } : undefined
  const from = activity.data?.from
  const through = activity.data?.through
  const period = from && through && from !== through ? `${from} 至 ${through}` : through

  return (
    <PageContent nav="/peers" title={shellTitle} parents={marketFundList} parentPage={parentPage}>
      {!code ? (
        <PanelFeedback title="链接缺少基金代码" />
      ) : activity.isPending ? (
        <>
          <Skeleton className="h-10 w-1/3" />
          <div className="mt-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </>
      ) : activity.isError && activity.error instanceof ApiError && activity.error.status === 404 ? (
        <PanelFeedback title="未找到该基金" action={{ to: '/peers', label: '回到基金广场' }} />
      ) : (
        <>

          <PageHeading title={GROUP_LABEL[group]} detail meta={
              <p className="tabular">
                {[dossier?.company, code, period, `${rows.length} 人`, `金额已披露 ${amountCoverage} 人`].filter(Boolean).join(' · ')}
                {group !== 'hold' && rows.length > 0 ? ` · 合计 ${wan(totalAmount)}` : ''}
              </p>
          } actions={
            <Button
              label="导出名单"
              variant="secondary"
              size="sm"
              isDisabled={rows.length === 0}
              onClick={() =>
                exportCsv(
                  `${dossier?.name ?? code}-${GROUP_LABEL[group]}.csv`,
                  group === 'hold'
                    ? ['份额代码', '观察窗口', '平台', '数据范围', '达人', '持仓市值（元）', '观察日', '金额已披露/观察人数']
                    : ['份额代码', '观察窗口', '平台', '数据范围', '达人', '已确认金额（元）', '笔数', '最近操作', '金额已披露/观察人数'],
                  sortedRows.map(row =>
                    group === 'hold'
                      ? [code, period ?? '', row.platforms.join('、'), '已观察达人持仓', creatorDisplayName(row.name, row.id), row.amount ?? '', row.lastDay ?? '', amountCoverage]
                      : [code, period ?? '', row.platforms.join('、'), '已观察达人操作', creatorDisplayName(row.name, row.id), row.amount ?? '', row.ops, row.lastDay ?? '', amountCoverage],
                  ),
                )
              }
            />
          } />

          <section className="flex min-h-0 flex-1 flex-col pb-6">
            <DataTablePanel fill title="达人名单">
              {activity.isError ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
                  <span className="inline-block size-1.5 rounded-full bg-destructive" aria-hidden />
                  <span>{activity.error.message}</span>
                  <Button label="重试" variant="ghost" size="sm" onClick={() => void activity.refetch()} />
                </div>
              ) : sortedRows.length === 0 ? (
                <DataPlaceholder />
              ) : (
                <WindowedTable
                  aria-label="达人名单"
                  data={sortedRows as unknown as AstryxRow[]}
                  columns={columns}
                  idKey="id"
                  density="compact"
                  dividers="rows"
                  hasHover
                  textOverflow="truncate"
                  className="min-w-[680px] text-sm"
                  style={{ minWidth: 680 }}
                  plugins={{ sort: sortPlugin }}
                />
              )}
            </DataTablePanel>
          </section>
        </>
      )}
    </PageContent>
  )
}
