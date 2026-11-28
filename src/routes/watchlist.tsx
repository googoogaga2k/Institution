import { EMPTY } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { pixel, proportional, type TableColumn, type TablePlugin } from '@/components/ui/data-table'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, PageHeading } from '@/components/layout/data-page'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { CompanyLink } from '@/components/company-link'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/page-skeleton'
import { FavoriteButton } from '@/components/favorite-button'
import { useFavorites } from '@/lib/favorites'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { cn } from '@/lib/utils'

/** 金额单位元；后端 BigDecimal 可能下发字符串，统一归一化后折万展示 */
function toNumber(value: string | number) {
  return typeof value === 'number' ? value : Number(value)
}

function signedWan(value: number) {
  return `${value >= 0 ? '+' : '−'}${Math.abs(value / 1e4).toFixed(2)} 万`
}

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>

/**
 * 这一页的表在面板里滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll，
 * 让首列吸附和溢出提示继续生效。
 */
/** 本司行保留原来的淡底，不改配色。 */
const usRowPlugin: TablePlugin<AstryxRow> = {
  rowModel: 'flat',
  transformBodyRow(props, item) {
    if (item.isUs !== true) return props
    return {
      ...props,
      htmlProps: { ...props.htmlProps, className: cn(props.htmlProps.className, 'bg-primary/[0.03]') },
    }
  },
}

const columns: TableColumn<AstryxRow>[] = [
  {
    key: 'name',
    header: '基金',
    width: proportional(1.4, { minWidth: 200 }),
    renderCell: row => (
      <span>
        <DetailLink to="/fund/$code" params={{ code: String(row.id) }} className="font-medium transition-colors hover:text-primary">
          {String(row.name ?? row.id)}
        </DetailLink>
        <span className="block text-xs tabular text-muted-foreground">
          {String(row.id)}
          {row.isUs === true ? <span className="ml-2 text-primary">本公司</span> : null}
        </span>
      </span>
    ),
  },
  {
    key: 'owner',
    header: '基金公司',
    width: proportional(1, { minWidth: 140 }),
    renderCell: row =>
      typeof row.owner === 'string' && row.owner ? <CompanyLink owner={row.owner} /> : <span className="text-muted-foreground">{EMPTY}</span>,
  },
  {
    key: 'net30',
    header: '近 30 天达人净买入',
    align: 'end',
    width: pixel(140),
    renderCell: row => {
      if (row.netMissing === true || typeof row.net30 !== 'number') return <span className="text-muted-foreground">{EMPTY}</span>
      if (row.net30 === 0) return <span className="text-muted-foreground">{EMPTY}</span>
      return (
        <span className={cn('tabular', row.net30 > 0 ? 'text-positive' : 'text-negative')}>{signedWan(row.net30)}</span>
      )
    },
  },
  {
    key: 'holders',
    header: '持仓达人',
    align: 'end',
    width: pixel(110),
    renderCell: row =>
      row.holdersMissing === true || typeof row.holders !== 'number' ? (
        <span className="text-muted-foreground">{EMPTY}</span>
      ) : (
        <DetailLink
          to="/fund/$code/creators/$group"
          params={{ code: String(row.id), group: 'hold' }}
          search={{}}
          className="tabular transition-colors hover:text-primary"
        >
          {row.holders} 人
        </DetailLink>
      ),
  },
  {
    key: 'favorite',
    header: <span className="sr-only">收藏</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => <FavoriteButton kind="fund" id={String(row.id)} name={String(row.name ?? row.id)} sub={String(row.id)} />,
  },
]

/**
 * 自选观察：关注状态的管理面。
 *
 * 关注真值来自后端收藏（useFavorites，kind=fund）；
 * 名称 / 公司 / 本司标记与近 30 天达人净买入、持仓达人经 /peers/matrix 按 codes 批量补齐，
 * 补不到的列显示「未采集」，不编数字。今日加仓 / 减仓后端没有当日口径，已砍。
 */
export function Watchlist() {
  const favs = useFavorites().filter(item => item.kind === 'fund')
  const codes = useMemo(() => favs.map(item => item.id), [favs])
  const codesParam = codes.join(',')

  const matrix = useQuery({
    queryKey: peerKeys.matrix({ codes: codesParam }),
    queryFn: ({ signal }) => peerApi.matrix({ codes: codesParam }, signal),
    enabled: codes.length > 0,
    placeholderData: keepPreviousData,
  })

  const byCode = useMemo(
    () => new Map((matrix.data?.rows ?? []).map(row => [row.code, row])),
    [matrix.data],
  )

  const loading = codes.length > 0 && matrix.isLoading
  const failed = codes.length > 0 && matrix.isError

  return (
    <PageContent nav="/peers">
      <PageHeading
        title="我关注的基金"
        actions={
          favs.length > 0 ? (
            <span className="text-xs tabular text-muted-foreground">{favs.length} 只</span>
          ) : undefined
        }
      />

      {favs.length === 0 ? (
        <section className="border-t border-border">
          <DataPlaceholder title="暂无关注基金" />
        </section>
      ) : failed ? (
        <section className="border-t border-border">
          <PanelFeedback title="关注列表加载失败" />
          <div className="flex justify-center pb-10">
            <Button label="重试" variant="secondary" size="sm" onClick={() => void matrix.refetch()} />
          </div>
        </section>
      ) : loading ? (
        <section className="border-t border-border pt-6 space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </section>
      ) : (
        <DataTablePanel
          title="关注基金"
          meta={matrix.data?.anchorDate ? `数据日期 ${matrix.data.anchorDate} · 近 30 天达人净买入与持仓达人` : '近 30 天达人净买入与持仓达人'}
        >
          <WindowedTable
            aria-label="关注基金"
            data={favs.map(item => {
              const info = byCode.get(item.id)
              const net30 = info?.net30 == null ? null : toNumber(info.net30)
              return {
                id: item.id,
                name: info?.name ?? item.name,
                isUs: info?.isUs === true,
                owner: info?.owner ?? null,
                net30,
                netMissing: net30 === null || !Number.isFinite(net30),
                holders: info?.holders ?? null,
                holdersMissing: info?.holders == null,
              }
            })}
            columns={columns}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="sticky-first min-w-[720px] text-sm"
            style={{ minWidth: 720 }}
            plugins={{ us: usRowPlugin }}
          />
        </DataTablePanel>
      )}
    </PageContent>
  )
}
