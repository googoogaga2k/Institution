import { useCreatorPortraits } from '@/lib/creator-portraits'
import { creatorAttributeLabel, creatorDisplayName } from '@/lib/creator-labels'
import { EMPTY } from '@/lib/format'
import { WindowedTable } from '@/components/layout/windowed-table'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { pixel, proportional, type TableColumn } from '@/components/ui/data-table'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel } from '@/components/layout/data-page'
import { CompanyLink } from '@/components/company-link'
import { CreatorIdentity } from '@/components/creator-identity'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { FavoriteButton } from '@/components/favorite-button'
import { FundCell } from '@/components/entity-cell'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { Count, MetricCard, MetricStrip } from '@/components/metric-strip'
import { TableRowsSkeleton } from '@/components/page-skeleton'
import { useCompareRowsAll } from '@/lib/compare-api'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { useFavoritesQuery, type FavItem } from '@/lib/favorites'
import { cn } from '@/lib/utils'
import { Star, Users, Wallet } from 'lucide-react'

/**
 * 我的收藏：三类实体各一组 tab。
 *
 * 收藏真值在后端（lktc_portal_interest），本页只负责按 kind 过滤展示；
 * 展示数据用 matrix（基金）/ creator detail（达人）/ company（公司）批量补齐，
 * 后端没有的字段显示「未采集」，不编数字。
 */
const TABS = [
  { value: 'fund', label: '基金' },
  { value: 'creator', label: '达人' },
  { value: 'company', label: '基金公司' },
] as const

type Tab = (typeof TABS)[number]['value']

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>

/**
 * 面板要在内部纵向滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll，
 * 让首列吸附和溢出提示继续生效。
 */
function text(row: AstryxRow, key: string) {
  const value = row[key]
  return value == null ? null : String(value)
}

function flag(row: AstryxRow, key: string) {
  return row[key] === true
}

const fundColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'name',
    header: '基金',
    width: proportional(1.4, { minWidth: 220 }),
    renderCell: row => (
      <FundCell
        code={String(row.id)}
        name={text(row, 'name') ?? String(row.id)}
        trailing={flag(row, 'isUs') ? '本公司' : undefined}
        secondary={String(row.id)}
        favorite={false}
      />
    ),
  },
  {
    key: 'owner',
    header: '基金公司',
    width: proportional(1, { minWidth: 140 }),
    renderCell: row => row.owner ? <CompanyLink owner={String(row.owner)}/> : EMPTY,
  },
  {
    key: 'net30',
    header: '近 30 天达人净买入',
    align: 'end',
    width: pixel(140),
    renderCell: row => {
      if (flag(row, 'netMissing')) return <span className="text-muted-foreground">{EMPTY}</span>
      const value = num(row.net30 as string | number | null)
      return (
        <span className={cn('tabular', value > 0 ? 'text-positive' : value < 0 ? 'text-negative' : 'text-muted-foreground')}>
          {signedWan(value)}
        </span>
      )
    },
  },
  {
    key: 'holders',
    header: '持仓达人',
    align: 'end',
    width: pixel(110),
    renderCell: row => (
      <span className="tabular text-muted-foreground">{flag(row, 'holdersMissing') ? EMPTY : `${row.holders} 人`}</span>
    ),
  },
  {
    key: 'favorite',
    header: <span className="sr-only">收藏</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => <FavoriteButton kind="fund" id={String(row.id)} name={text(row, 'name') ?? String(row.id)} sub={String(row.id)} />,
  },
]

const creatorColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'name',
    header: '达人',
    width: proportional(1.2, { minWidth: 160 }),
    renderCell: row => (
      <CreatorIdentity id={String(row.id)} name={text(row, 'name')} avatar={text(row, 'avatar')}/>
    ),
  },
  {
    key: 'fans',
    header: '粉丝',
    align: 'end',
    width: pixel(100),
    renderCell: row => (
      <span className="tabular text-muted-foreground">
        {row.fans == null ? EMPTY : `${(num(row.fans as string | number) / 10000).toFixed(1)} 万`}
      </span>
    ),
  },
  {
    key: 'holdingFunds',
    header: '持仓笔数',
    align: 'end',
    width: pixel(100),
    renderCell: row => <span className="tabular">{row.holdingFunds == null ? EMPTY : String(row.holdingFunds)}</span>,
  },
  {
    key: 'holdingValue',
    header: '持仓合计',
    align: 'end',
    width: pixel(120),
    renderCell: row => {
      const value = num(row.holdingValue as string | number | null)
      return <span className={cn('tabular', value <= 0 && 'text-muted-foreground')}>{row.holdingValue == null ? EMPTY : wan(value)}</span>
    },
  },
  {
    key: 'updated',
    header: '数据更新',
    width: pixel(120),
    renderCell: row => <span className="text-sm text-muted-foreground">{text(row, 'updated') ?? EMPTY}</span>,
  },
  {
    key: 'favorite',
    header: <span className="sr-only">收藏</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => (
      <FavoriteButton kind="creator" id={String(row.id)} name={creatorDisplayName(text(row, 'name'), String(row.id))} sub={creatorAttributeLabel(text(row, 'sub'))} />
    ),
  },
]

const companyColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'id',
    header: '基金公司',
    width: proportional(1, { minWidth: 200 }),
    renderCell: row => (
      <span>
        <CompanyLink owner={String(row.id)}/>
        {flag(row, 'isUs') ? <span className="ml-2 text-xs text-primary">本公司</span> : null}
      </span>
    ),
  },
  {
    key: 'fundCount',
    header: '旗下基金',
    align: 'end',
    width: pixel(110),
    renderCell: row => <span className="tabular">{row.fundCount == null ? EMPTY : String(row.fundCount)}</span>,
  },
  {
    key: 'aumTotal',
    header: '规模合计',
    align: 'end',
    width: pixel(120),
    renderCell: row => (
      <span className="tabular">{flag(row, 'aumMissing') ? EMPTY : `${(num(row.aumTotal as string | number) / 1e8).toFixed(0)} 亿`}</span>
    ),
  },
  {
    key: 'favorite',
    header: <span className="sr-only">收藏</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => <FavoriteButton kind="company" id={String(row.id)} name={String(row.id)} sub={flag(row, 'isUs') ? '本公司' : '同业'} />,
  },
]

function num(value: string | number | null | undefined) {
  const n = value == null ? 0 : Number(value)
  return Number.isFinite(n) ? n : 0
}

function wan(value: string | number | null) {
  const n = num(value)
  if (n === 0) return '0 元'
  const w = n / 1e4
  return `${Math.abs(w) >= 100 ? w.toFixed(0) : w.toFixed(2)} 万`
}

function signedWan(value: string | number | null) {
  const n = num(value)
  return `${n >= 0 ? '+' : '−'}${Math.abs(n / 1e4).toFixed(2)} 万`
}

export function Favorites() {
  const search = useSearch({ from: '/_authenticated/favorites' })
  const navigate = useNavigate({ from: '/favorites' })
  const favorites = useFavoritesQuery()
  const favs = favorites.data ?? []
  const tab: Tab = search.tab === 'creator' || search.tab === 'company' ? search.tab : 'fund'

  const groups = {
    fund: favs.filter(item => item.kind === 'fund'),
    creator: favs.filter(item => item.kind === 'creator'),
    company: favs.filter(item => item.kind === 'company'),
  }

  return (
    <PageContent nav="/peers" title="我的收藏" parents={[{ label: '基金与同业', href: '/peers', nav: '/peers' }]}>
      <h1 className="sr-only">我的收藏</h1>

      <ViewTabs
        label="收藏类型"
        panelId="favorites-view"
        value={tab}
        items={TABS.map(item => ({ value: item.value, label: favorites.data ? `${item.label} ${groups[item.value].length}` : item.label }))}
        onSelect={next =>
          void navigate({ search: old => ({ ...old, tab: next === 'fund' ? undefined : next }), replace: true, resetScroll: false })
        }
      />

      <ViewTabPanel id="favorites-view" value={tab} className="flex min-w-0 flex-1 flex-col">
        {favorites.isError ? <PanelFeedback title="收藏列表加载失败" onRetry={() => void favorites.refetch()}/>
          : favorites.isPending ? <TableRowsSkeleton/>
          : tab === 'fund' ? <FundFavorites favs={groups.fund}/> : tab === 'creator' ? <CreatorFavorites favs={groups.creator}/> : <CompanyFavorites favs={groups.company}/>}
      </ViewTabPanel>
    </PageContent>
  )
}

type MatrixRow = Awaited<ReturnType<typeof peerApi.matrix>>['rows'][number]

function FundFavorites({ favs }: { favs: FavItem[] }) {
  const codes = favs.map(fav => fav.id).join(',')
  const matrix = useQuery({
    // 与「自选观察」页共用同一个 key：同一份 matrix 不重复取两次
    queryKey: peerKeys.matrix({ codes }),
    queryFn: ({ signal }) => peerApi.matrix({ codes }, signal),
    enabled: codes !== '',
  })
  const byCode = new Map((matrix.data?.rows ?? []).map(row => [row.code, row]))
  const rows = favs.map(fav => ({ fav, row: byCode.get(fav.id) as MatrixRow | undefined }))
  const observedFlows = rows.filter(item => item.row?.net30 != null)
  const totalNet = observedFlows.reduce((sum, item) => sum + num(item.row?.net30), 0)

  if (favs.length === 0) {
    return (
      <DataPlaceholder title="还没有收藏基金" actions={<Link to="/peers" className="rounded-lg bg-primary/8 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/15">去基金广场</Link>}/>
    )
  }
  if (matrix.isError) return <PanelFeedback title="收藏基金数据加载失败" onRetry={() => void matrix.refetch()}/>
  if (matrix.isLoading) {
    return <TableRowsSkeleton/>
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <MetricStrip columns={3}>
        <MetricCard icon={<Star />} label="收藏基金" value={<Count value={rows.length} unit="只" />} note={observedFlows.length ? `近 30 天达人净买入 ${signedWan(totalNet)} · 已披露 ${observedFlows.length} 只` : '暂无已披露的达人交易金额'} />
        <MetricCard icon={<Wallet />} label="近 30 天净买入为正" value={observedFlows.length ? <Count value={observedFlows.filter(item => num(item.row?.net30) > 0).length} unit="只" /> : EMPTY} />
        <MetricCard icon={<Users />} label="有达人持仓" value={rows.some(item => item.row?.holders != null) ? <Count value={rows.filter(item => num(item.row?.holders) > 0).length} unit="只" /> : EMPTY} note={`${rows.filter(item => item.row?.holders == null).length} 只未采集`} />
      </MetricStrip>

      <div className="flex min-h-0 flex-1 flex-col pt-3">
        <DataTablePanel fill title="收藏的基金">
          <WindowedTable
            aria-label="收藏的基金"
            data={rows.map(({ fav, row }) => ({
              id: fav.id,
              name: row?.name ?? fav.name,
              isUs: row?.isUs === true,
              owner: row?.owner ?? null,
              net30: row?.net30 ?? null,
              holders: row?.holders ?? null,
              netMissing: row?.net30 == null,
              holdersMissing: row?.holders == null,
            }))}
            columns={fundColumns}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="sticky-first min-w-[880px] text-sm"
            style={{ minWidth: 880 }}
          />
        </DataTablePanel>
      </div>
    </section>
  )
}

function CreatorFavorites({ favs }: { favs: FavItem[] }) {
  // 一次 /compare 取回全部达人的持仓与净额；原来对每位达人各发一次 /creators/{id}，
  // 收藏 10 位就是 10 个并发请求，而它们要算的东西完全一样
  const ids = useMemo(() => favs.map(fav => fav.id), [favs])
  const portraits = useCreatorPortraits(ids)
  const compare = useCompareRowsAll('creator', ids)
  const byId = new Map(compare.data?.creators.map(row => [row.id, row]) ?? [])
  const rows = favs.map(fav => ({ fav, detail: byId.get(fav.id) }))
  const totalHolding = rows.reduce((sum, item) => sum + num(item.detail?.holdingValue), 0)

  if (favs.length === 0) {
    return (
      <DataPlaceholder title="还没有收藏达人" actions={<Link to="/creators" className="rounded-lg bg-primary/8 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/15">去达人库</Link>}/>
    )
  }

  if (compare.isError) return <PanelFeedback title="收藏明细加载失败" onRetry={compare.retry}/>
  if (compare.isLoading) return <TableRowsSkeleton/>

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <MetricStrip columns={3}>
        <MetricCard icon={<Star />} label="收藏达人" value={<Count value={rows.length} unit="位" />} note="按最近收藏排序" />
        <MetricCard icon={<Wallet />} label="持仓合计" value={rows.some(item => item.detail?.holdingValue != null) ? wan(totalHolding) : EMPTY}
          note={`已披露 ${rows.filter(item => item.detail?.holdingValue != null).length} / ${rows.length} 位`} />
        <MetricCard
          icon={<Users />}
          label="有持仓记录"
          value={rows.some(item => item.detail?.holdingFunds != null) ? <Count value={rows.filter(item => (item.detail?.holdingFunds ?? 0) > 0).length} unit="位" /> : EMPTY}
        />
      </MetricStrip>

      <div className="flex min-h-0 flex-1 flex-col pt-3">
        <DataTablePanel fill title="收藏的达人">
          <WindowedTable
            aria-label="收藏的达人"
            data={rows.map(({ fav, detail }) => ({
              id: fav.id,
              name: detail?.name ?? fav.name,
              avatar: portraits[fav.id],
              sub: fav.sub ?? null,
              fans: detail?.fans ?? null,
              holdingFunds: detail?.holdingFunds ?? null,
              holdingValue: detail?.holdingValue ?? null,
              updated: detail?.updated ?? null,
            }))}
            columns={creatorColumns}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="sticky-first min-w-[760px] text-sm"
            style={{ minWidth: 760 }}
          />
        </DataTablePanel>
      </div>
    </section>
  )
}

function CompanyFavorites({ favs }: { favs: FavItem[] }) {
  // 同理：一次 /compare?kind=company 拿到全部公司的产品数、规模、本司标记
  const owners = useMemo(() => favs.map(fav => fav.id), [favs])
  const compare = useCompareRowsAll('company', owners)
  const byOwner = new Map((compare.data?.companies ?? []).map(row => [row.owner, row]))
  const rows = favs.map(fav => ({ fav, company: byOwner.get(fav.id) }))
  const totalAum = rows.reduce((sum, item) => sum + num(item.company?.aumTotal), 0)

  if (favs.length === 0) {
    return (
      <DataPlaceholder title="还没有收藏基金公司" actions={<Link to="/peers" className="rounded-lg bg-primary/8 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/15">浏览基金公司</Link>}/>
    )
  }

  if (compare.isError) return <PanelFeedback title="收藏明细加载失败" onRetry={compare.retry}/>
  if (compare.isLoading) return <TableRowsSkeleton/>

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <MetricStrip columns={3}>
        <MetricCard icon={<Star />} label="收藏公司" value={<Count value={rows.length} unit="家" />} note="按最近收藏排序" />
        <MetricCard icon={<Wallet />} label="规模合计" value={rows.some(item => item.company?.aumTotal != null) ? `${(totalAum / 1e8).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 亿` : EMPTY} note={`已披露 ${rows.filter(item => item.company?.aumTotal != null).length} / ${rows.length} 家`} />
        <MetricCard
          icon={<Users />}
          label="本公司公司"
          value={byOwner.size ? <Count value={rows.filter(item => item.company?.isUs).length} unit="家" /> : EMPTY}
        />
      </MetricStrip>

      <div className="flex min-h-0 flex-1 flex-col pt-3">
        <DataTablePanel fill title="收藏的基金公司">
          <WindowedTable
            aria-label="收藏的基金公司"
            data={rows.map(({ fav, company }) => ({
              id: fav.id,
              isUs: company?.isUs === true,
              fundCount: company?.fundCount ?? null,
              aumTotal: company?.aumTotal ?? null,
              aumMissing: company?.aumTotal == null,
            }))}
            columns={companyColumns}
            idKey="id"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="sticky-first min-w-[640px] text-sm"
            style={{ minWidth: 640 }}
          />
        </DataTablePanel>
      </div>
    </section>
  )
}
