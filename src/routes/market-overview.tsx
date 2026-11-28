import { WindowedTable } from '@/components/layout/windowed-table'
import { Card } from '@/components/ui/card'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useMemo, useState, type ReactNode } from 'react'
import { RotateCw } from 'lucide-react'
import { Table, pixel, proportional, useTableRowExpansion, useTableSortable, useTableStickyColumns, type TableColumn, type TablePlugin, type TableSortState } from '@/components/ui/data-table'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel } from '@/components/layout/data-page'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { PickButton } from '@/components/pick-tray'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { ValueBar, AnalyticalChart, TrendAreaChart } from '@/components/charts'
import { DropdownMenu } from '@/components/ui/dropdown-menu'
import { Segmented } from '@/components/segmented'
import { FilterMenu } from '@/components/filter-menu'
import { ActiveFilters } from '@/components/active-filters'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { PriceChange } from '@/components/price-change'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { KeywordInput } from '@/components/keyword-input'
import { Skeleton } from '@/components/page-skeleton'
import { useSort } from '@/lib/sort'
import { EMPTY, num, pct, rank, signed, tone } from '@/lib/format'
import {
  useMarketNews,
  useMarketOverview,
  useNewsDetail,
  useNewsTags,
  useRefreshMarket,
  type MarketRefreshBlock,
  useSectorBoard,
  useSectorDetail,
  useThemes,
  useTracks,
  type FundRef,
  type IndexTrendPoint,
  type MarketNewsRow,
} from '@/lib/market-api'
import { cn } from '@/lib/utils'
import { MarketFundRank } from './market-fund-rank'

/**
 * 市场行情：概览 / 基金涨跌榜 / 行业板块 / 主题热点 / 财经资讯 / 基金赛道。
 *
 * 全部数字都来自后端 `/portal/pc/market/**`（腾讯 / 新浪公开行情、东财快讯、巨潮公告、
 * 基金主数据），页面不再持有任何示例数据。三件事在这页是铁律：
 *   1. 拿不到的字段显示「—」，不写 0、不估算；
 *   2. 每个面板自己带口径（成交额含哪些市场、资金是哪个口径、关联基金按什么匹配）；
 *   3. 加载 / 空 / 失败三态都在表格内部表达，不留白屏。
 */
const MARKET_VIEWS = [
  { value: 'overview', label: '市场概览' },
  { value: 'fundRank', label: '基金涨跌榜' },
  { value: 'sector', label: '行业板块' },
  { value: 'theme', label: '主题热点' },
  { value: 'news', label: '财经资讯' },
  { value: 'fund', label: '基金赛道' },
] as const

type MarketView = (typeof MARKET_VIEWS)[number]['value']

const SCOPES = [
  { value: 'all', label: '全部' },
  { value: 'our', label: '本公司覆盖' },
  { value: 'empty', label: '本公司空缺' },
] as const

const SECTOR_TYPES = [
  { value: 'industry', label: '行业' },
  { value: 'concept', label: '概念' },
] as const

type SectorType = (typeof SECTOR_TYPES)[number]['value']
type SectorSortKey = 'pct' | 'mainInflow' | 'amount'

/** Astryx Table 的行类型只能是 Record。 */
type AstryxRow = Record<string, unknown>

/**
 * 市场表格在面板里滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll，
 * 让首列吸附和溢出提示继续生效。
 */
const sectorTableViewport: TablePlugin<AstryxRow> = {
  transformScrollWrapper: wrapper => ({
    ...wrapper,
    htmlProps: { ...wrapper.htmlProps, className: cn('table-scroll', wrapper.htmlProps.className) },
  }),
}

function unitHeader(label: string, unit?: string) {
  return (
    <span>
      {label}
      {unit ? <span className="ml-1 text-muted-foreground/70">{unit}</span> : null}
    </span>
  )
}

/** 元 → 亿。后端一律下发元，单位换算只在前端做一次 */
const toYi = (yuan: number | null | undefined) => (yuan === null || yuan === undefined ? null : yuan / 1e8)

/** 选题打点用的日期，按北京时间取，不用 toISOString（会跨日） */
const TODAY = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })

export function MarketOverview() {
  const search = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const view: MarketView = search.view ?? 'overview'
  const scope = SCOPES.find(item => item.value === search.scope)?.value ?? 'all'
  const refresh = useRefreshMarket()
  const refreshBlock: MarketRefreshBlock | null = view === 'fund' || view === 'fundRank' ? null
    : view === 'news' ? 'news' : view === 'theme' ? 'hotspots' : 'quotes'
  const refreshMatchesView = refresh.variables === refreshBlock

  return (
    <PageContent>
      <h1 className="sr-only">市场行情</h1>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border py-1">
        <ViewTabs
          label="市场行情视图"
          panelId="market-view"
          value={view}
          items={MARKET_VIEWS}
          className="min-w-0 max-w-full flex-1 border-b-0"
          onSelect={next =>
            void navigate({ search: old => ({ ...old, view: next === 'overview' ? undefined : next }), replace: true, resetScroll: false })
          }
        />
        {(view === 'fund' || refreshBlock) && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {view === 'fund' ? (
              <Segmented
                value={scope}
                options={SCOPES.map(item => ({ value: item.value, label: item.label }))}
                onChange={value => void navigate({ search: old => ({ ...old, scope: value === 'all' ? undefined : value }), replace: true, resetScroll: false })}
              />
            ) : null}
            {refreshBlock && <Tooltip content="更新当前分区"><Button
              label="刷新"
              size="sm"
              variant="secondary"
              isLoading={refresh.isPending}
              icon={<RotateCw className="size-3.5" aria-hidden />}
              onClick={() => refresh.mutate(refreshBlock)}
            /></Tooltip>}
            {refreshMatchesView && (refresh.isError || refresh.data) ? (
              <span role="status" className="text-xs text-muted-foreground">
                {refresh.isError ? '刷新失败' : refresh.data === 'updated' ? '已更新'
                  : refresh.data === 'syncing' ? '后台仍在同步' : '未获取新数据'}
              </span>
            ) : null}
          </div>
        )}
      </div>

      <ViewTabPanel id="market-view" value={view} className="flex min-w-0 flex-1 flex-col">
        {view === 'overview' ? <MarketSnapshot /> : null}
        {view === 'fundRank' ? <MarketFundRank /> : null}
        {view === 'sector' ? <SectorBoard /> : null}
        {view === 'theme' ? <ThemeBoard /> : null}
        {view === 'news' ? <NewsBoard /> : null}
        {view === 'fund' ? <FundTrack scope={scope} /> : null}
      </ViewTabPanel>
    </PageContent>
  )
}

/** 表格外的加载 / 失败。文案与原来写在 tbody 里的一致。 */
function PanelState({ kind, message, onRetry }: {
  kind: 'loading' | 'error'
  message?: string
  onRetry?: () => void
}) {
  if (kind === 'loading') {
    return (
      <div className="space-y-2 px-4 py-8" aria-busy="true" aria-live="polite">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-4 w-full" style={{ opacity: 1 - index * 0.12 }} />
        ))}
      </div>
    )
  }
  return <PanelFeedback title={message ?? '市场数据加载失败'} onRetry={onRetry}/>
}

const indexColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'name',
    header: '指数',
    width: proportional(1.2, { minWidth: 180 }),
    renderCell: row => (
      <span>
        <span className="font-medium">{String(row.name)}</span>
        <span className="ml-2 text-xs figure text-muted-foreground">{String(row.code).split('.')[0]}</span>
      </span>
    ),
  },
  {
    key: 'close',
    header: '收盘',
    align: 'end',
    width: pixel(120),
    renderCell: row => <span className="figure">{num(row.close as number | null, 2)}</span>,
  },
  {
    key: 'changePct',
    header: '涨跌幅',
    align: 'end',
    width: pixel(112),
    renderCell: row => <PriceChange value={row.changePct as number | null} className="figure" />,
  },
  {
    key: 'amount',
    header: unitHeader('成交额', '亿'),
    align: 'end',
    width: pixel(112),
    renderCell: row => <span className="figure text-muted-foreground">{num(toYi(row.amountYuan as number | null), 0)}</span>,
  },
  {
    key: 'trend',
    header: '近 20 日',
    align: 'end',
    width: pixel(136),
    renderCell: row => {
      const trend = row.trend as IndexTrendPoint[]
      return (
        <span className="ml-auto inline-flex w-[104px]">
          {trend.length > 1 ? (
            <TrendAreaChart compact height={28} data={indexPoints(trend)} label={`${String(row.name)}近 20 日走势`} formatValue={indexReading} />
          ) : (
            <span className="block w-full text-right text-xs text-muted-foreground">{EMPTY}</span>
          )}
        </span>
      )
    },
  },
]

const indexPoints = (trend: IndexTrendPoint[]) => trend.map(point => ({ time: point.date, value: point.close }))
const indexReading = (value: number) => num(value, 2) + ' 点'
const indexTick = (value: number) => num(value, 2)

/** 概览先显示所选指数和基金涨跌，完整指数仍可向下查看。 */
function MarketSnapshot() {
  const query = useMarketOverview()
  const sectors = useSectorBoard({type:'industry',sort:'pct',order:'desc'})
  const related = (sectors.data?.rows ?? []).filter(row => row.relatedFunds.some(f => f.self)).sort((a,b) => Math.abs(b.pct ?? 0)-Math.abs(a.pct ?? 0)).slice(0,5)
  const data = query.data
  const { index } = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const indices = data?.indices ?? []
  const chosen = indices.find(item => item.code === index) ?? indices.find(item => item.trend.length > 1) ?? indices[0]

  const [days, setDays] = useState(20)
  const samples = chosen?.trend.slice(-days) ?? []
  const byChange = indices.toSorted((a, b) => (b.changePct ?? -Infinity) - (a.changePct ?? -Infinity))
  const selectIndex = (code: string) => void navigate({
    search: old => ({ ...old, index: code }), replace: true, resetScroll: false,
  })

  if (query.isPending) return <PanelState kind="loading" />
  if (query.isError || !data) return <PanelState kind="error" onRetry={() => void query.refetch()} />
  const breadth = data.breadth
  const metrics = [
    { label: '两市成交额', value: data.flow.turnoverYuan == null ? EMPTY : num(toYi(data.flow.turnoverYuan), 0) + ' 亿' },
    { label: '主力净额', value: data.flow.mainNetYuan == null ? EMPTY : signed(toYi(data.flow.mainNetYuan), 1) + ' 亿', color: tone(data.flow.mainNetYuan) },
    { label: '上涨 / 下跌家数', value: breadth ? num(breadth.up, 0) + ' / ' + num(breadth.down, 0) : EMPTY },
    { label: '涨停 / 跌停家数', value: breadth ? num(breadth.limitUp, 0) + ' / ' + num(breadth.limitDown, 0) : EMPTY },
  ]
  return (
    <section className="flex flex-col gap-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-foreground">市场概览</h1>
        <span className="text-xs text-ink-secondary">{data.tradeDate} · {data.phaseText}</span>
      </div>
      <Card className="rounded-lg border border-border/80 bg-card"><div className="flex flex-col gap-3"><div className="flex items-center justify-between border-b border-border/70 pb-2.5"><h3 className="panel-title-art">本公司基金相关板块</h3><Link to="/market" search={{view:'sector'}} className="text-xs font-medium text-muted-foreground transition-colors hover:text-primary hover:underline">全部板块 ↗</Link></div>
        {sectors.isPending ? <Skeleton className="h-20"/> : sectors.isError ? <PanelState kind="error" onRetry={() => void sectors.refetch()}/> : related.length ? <ul className="grid gap-2.5 md:grid-cols-2">{related.map(r => <li key={r.code} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-md border border-border/75 bg-muted/35 px-3 py-2.5 text-sm">
          <strong className="font-semibold text-foreground">{r.name}</strong><PriceChange value={r.pct}/>{r.relatedFunds.filter(f=>f.self).slice(0,3).map(f=><Link key={f.code} to="/fund/$code" params={{code:f.code}} className="rounded border border-border/80 bg-card px-2 py-0.5 text-xs font-medium text-foreground/85 transition-colors hover:border-primary/40 hover:text-primary">{f.name}</Link>)}</li>)}</ul> : <DataPlaceholder title="当前行业快照暂无关联本公司基金"/>}</div></Card>
      <section aria-label="市场指标" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(metric => <Card key={metric.label}><div className="flex flex-col gap-2">
          <span className="card-title-art text-sm text-ink-secondary">{metric.label}</span>
          <span className={cn('tabular text-2xl leading-tight font-bold tracking-tight', metric.color)}>{metric.value}</span>
        </div></Card>)}
      </section>
      {chosen ? <section className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <Card className="min-w-0"><div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">{chosen.name}走势</h3>
        <DropdownMenu button={{ label: '近 ' + days + ' 个交易日', variant: 'secondary', size: 'lg' }} hasChevron
          items={[5, 10, 20].map(value => ({ label: '近 ' + value + ' 个交易日', onClick: () => setDays(value) }))} />
          </div>
          {samples.length > 1 ? <TrendAreaChart dashboard height={340} formatValue={indexReading} formatAxisValue={indexTick}
            data={indexPoints(samples)}
            label={chosen.name + '近 ' + days + ' 个交易日收盘走势'} /> : <DataPlaceholder title="暂无可展示的收盘走势" />}
        </div></Card>
        <Card className="min-w-0"><div className="flex flex-col gap-4">
          <h3 className="text-base font-semibold text-foreground">主要指数涨跌幅</h3>
          <ul className="divide-y divide-border">{byChange.map(item => <li key={item.code}>
            <button type="button" aria-pressed={chosen.code === item.code} onClick={() => selectIndex(item.code)}
              className="flex w-full items-center justify-between gap-2 rounded-sm py-3 text-left hover:bg-muted/50 focus-visible:outline-ring">
              <div className="flex flex-col gap-1"><span className="font-bold text-foreground">{item.name}</span><span className="text-xs text-ink-secondary">{item.code}</span></div>
              <div className="flex flex-col items-end gap-1"><span className="tabular text-sm text-foreground">{num(item.close, 2)}</span><PriceChange value={item.changePct} className="text-xs" /></div>
            </button>
          </li>)}</ul>
        </div></Card>
      </section> : <DataPlaceholder title="暂无指数行情" />}
      <Card id="market-index-details"><div className="flex flex-col gap-4">
        <h3 className="text-base font-semibold text-foreground">指数明细</h3>
        {indices.length ? <WindowedTable aria-label="主要指数" data={indices as unknown as AstryxRow[]} columns={indexColumns}
          idKey="code" dividers="rows" hasHover textOverflow="truncate" className="sticky-first" /> : <DataPlaceholder />}
      </div></Card>
      <MarketFundRank preview />
    </section>
  )
}

/**
 * 行业板块：涨跌 + 资金流 + 龙头股 + 相关基金。
 *
 * 列宽与对齐的取舍：三列数字用同一套 COL.num（右对齐、左侧留 20px 缓冲），
 * 「龙头股」拆成名称（左对齐）+ 涨跌幅（右对齐）两个槽位。
 * 数字和文字混在同一列，换什么字体都对不齐——列的对齐只对「同类值」有意义。
 *
 * 行展开即板块详情（多周期 / 资金分档 / 涨跌家数 / 关联基金 / 关联资讯），
 * 用的是 `GET /sectors/{code}`，与列表同一次快照口径。
 */
const SECTOR_SORT_KEYS: SectorSortKey[] = ['pct', 'mainInflow', 'amount']

function SectorBoard() {
  const search = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const sectorType: SectorType = search.sectorType === 'concept' ? 'concept' : 'industry'
  const sortKey: SectorSortKey = SECTOR_SORT_KEYS.find(key => key === search.sectorSort) ?? 'mainInflow'
  const sortDir: 'asc' | 'desc' = search.sectorDir === 'asc' ? 'asc' : 'desc'
  const [openCode, setOpenCode] = useState<string | null>(null)

  const query = useSectorBoard({ type: sectorType, keyword: search.q, sort: sortKey, order: sortDir })
  const data = query.data

  /**
   * 表头点击仍写 sectorSort / sectorDir。同一列再点切升降序，换列从降序开始。
   * 默认主力净流入降序不进 URL。插件点新列会先给 asc，这里改回 desc。
   */
  const sortPlugin = useTableSortable({
    sort: [{ sortKey, direction: sortDir === 'asc' ? 'ascending' : 'descending' }],
    allowUnsortedState: false,
    onSortChange: (next: TableSortState) => {
      const key = next[0]?.sortKey
      if (key !== 'pct' && key !== 'mainInflow' && key !== 'amount') return
      const nextDir = key === sortKey ? (next[0].direction === 'ascending' ? 'asc' : 'desc') : 'desc'
      void navigate({
        search: old => ({
          ...old,
          sectorSort: key === 'mainInflow' ? undefined : key,
          sectorDir: nextDir === 'desc' ? undefined : nextDir,
        }),
        replace: true,
        resetScroll: false,
      })
    },
  })
  const expandedKeys = useMemo(() => new Set(openCode ? [openCode] : []), [openCode])
  const stickyColumns = useTableStickyColumns<AstryxRow>({ startKeys: ['name'] })
  const expandPlugin = useTableRowExpansion<AstryxRow>({
    expandedKeys,
    onToggle: code => setOpenCode(current => current === code ? null : code),
    getRowKey: row => String(row.code),
    getRowLabel: row => String(row.name),
    renderExpanded: row => <SectorDetailPanel code={String(row.code)} type={sectorType} tradeTime={data?.tradeTime ?? null} pctAtTime={row.pct as number | null} />,
    hasRowClickExpansion: true,
  })
  const sectorColumns = useMemo<TableColumn<AstryxRow>[]>(
    () => [
      {
        key: 'name',
        header: '板块',
        width: proportional(1.2, { minWidth: 140 }),
        renderCell: row => <span className="block truncate font-semibold">{String(row.name)}</span>,
      },
      {
        key: 'pct',
        header: '涨跌幅',
        align: 'end',
        width: pixel(112),
        sortable: true,
        renderCell: row => <PriceChange value={row.pct as number | null} className="figure" />,
      },
      {
        key: 'mainInflow',
        header: unitHeader('资金净流入', '亿'),
        align: 'end',
        width: pixel(132),
        sortable: true,
        renderCell: row => (
          <span className={cn('figure', tone(row.mainInflowYuan as number | null))}>{signed(toYi(row.mainInflowYuan as number | null), 1)}</span>
        ),
      },
      {
        key: 'amount',
        header: unitHeader('成交额', '亿'),
        align: 'end',
        width: pixel(112),
        sortable: true,
        renderCell: row => <span className="figure text-muted-foreground">{num(toYi(row.amountYuan as number | null), 0)}</span>,
      },
      {
        key: 'leader',
        header: '龙头股',
        width: pixel(240),
        renderCell: row =>
          row.leaderName ? (
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 truncate">{String(row.leaderName)}</span>
              <PriceChange value={row.leaderPct as number | null} className="figure w-[80px] shrink-0" />
            </span>
          ) : (
            <span className="text-muted-foreground">{EMPTY}</span>
          ),
      },
      {
        key: 'funds',
        header: '相关基金',
        width: pixel(320),
        renderCell: row => (
          <FundLinks funds={row.relatedFunds as FundRef[]} total={Number(row.relatedFundCount)} maxWidth="max-w-[220px]" />
        ),
      },
      {
        key: 'pick',
        header: <span className="sr-only">选题</span>,
        align: 'end',
        width: pixel(56),
        renderCell: row => (
          <PickButton
            pick={{
              key: `market:sector:${String(row.name)}`,
              code: '',
              name: String(row.name),
              source: 'market',
              note: `板块涨跌 ${pct(row.pct as number | null)} · 主力净流入 ${signed(toYi(row.mainInflowYuan as number | null), 1)} 亿 · 关联基金 ${num(row.relatedFundCount as number, 0)} 只`,
              at: TODAY,
            }}
          />
        ),
      },
    ],
    [],
  )

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <DataTablePanel
        fill
        title={data?.typeText ?? '行业板块'}
        meta={data ? `${num(data.total, 0)} 个板块 · 行情时间 ${data.tradeTime ?? EMPTY}` : undefined}
        actions={
          <div className="flex items-center gap-2">
            <KeywordInput
              label="搜索板块名称"
              isLabelHidden
              size="sm"
              width={132}
              value={search.q ?? ''}
              placeholder="搜索板块"
              hasClear
              onSearch={value =>
                void navigate({ search: old => ({ ...old, q: value || undefined }), replace: true, resetScroll: false })}
            />
            <Segmented
              value={sectorType}
              options={SECTOR_TYPES.map(item => ({ value: item.value as SectorType, label: item.label }))}
              onChange={value =>
                void navigate({
                  search: old => ({ ...old, sectorType: value === 'industry' ? undefined : value }),
                  replace: true,
                  resetScroll: false,
                })}
            />
          </div>
        }
      >
        {query.isPending ? <PanelState kind="loading" /> : null}
        {query.isError ? <PanelState kind="error" onRetry={() => void query.refetch()} /> : null}
        {data && data.rows.length === 0 ? (
          <DataPlaceholder />
        ) : null}
        {data && data.rows.length > 0 ? (
          <Table
            aria-label={data.typeText ?? '行业板块'}
            data={data.rows as unknown as AstryxRow[]}
            columns={sectorColumns}
            idKey="code"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="min-w-[1120px] text-sm"
            style={{ minWidth: 1120 }}
            plugins={{ sort: sortPlugin, expand: expandPlugin, sticky: stickyColumns, viewport: sectorTableViewport }}
          />
        ) : null}
      </DataTablePanel>
    </section>
  )
}

/**
 * 关联基金：单行展示，超出的用「+N」表达。
 *
 * 一律 nowrap + 定宽截断：列宽 320px 放两条 140px 的名称刚好，换行会把这一行
 * 从 35px 顶到 52px，同页出现两种行高——这正是要避免的。
 */
function FundLinks({ funds, total, maxWidth = 'max-w-[140px]', max = 2 }: {
  funds: FundRef[]
  total: number
  maxWidth?: string
  max?: number
}) {
  if (funds.length === 0) return <span className="text-muted-foreground">{EMPTY}</span>
  const shown = funds.slice(0, max)
  const rest = total - shown.length
  return (
    <div className="flex items-baseline gap-x-2 overflow-hidden whitespace-nowrap">
      {shown.map(fund => (
        <DetailLink
          key={fund.code}
          to="/fund/$code"
          params={{ code: fund.code }}
          className={cn('truncate hover:text-primary', maxWidth, fund.self && 'text-primary')}
        >
          {fund.name}
        </DetailLink>
      ))}
      {rest > 0 ? <span className="shrink-0 text-xs text-muted-foreground">+{rest}</span> : null}
    </div>
  )
}

/** 板块详情：一次取 `GET /sectors/{code}`，展开时才请求 */
function SectorDetailPanel({ code, type, tradeTime, pctAtTime }: { code: string; type: SectorType; tradeTime: string | null; pctAtTime: number | null }) {
  const query = useSectorDetail(code, type)

  if (query.isPending) {
    return (
      <div className="space-y-2 border-t border-border/60 bg-muted/25 px-4 py-3" aria-busy="true">
        <Skeleton className="h-3.5 w-2/3" />
        <Skeleton className="h-3.5 w-1/2" />
      </div>
    )
  }
  if (query.isError) {
    return (
      <div className="flex items-center gap-2 border-t border-border/60 bg-muted/25 px-4 py-3">
        <span className="inline-block size-1.5 rounded-full bg-destructive" aria-hidden />
        <span className="text-xs">数据加载失败</span>
        <Button label="重试" variant="ghost" size="sm" onClick={() => void query.refetch()} />
      </div>
    )
  }

  const { row, relatedNews, relatedFundBasis } = query.data
  const citation = [row.name + '（' + code + '）', tradeTime, pctAtTime != null ? '板块涨跌 ' + pct(pctAtTime) : null,
    '来源：市场行情 / 行业板块', new URL('/market?view=sector&sectorType='+type+'&q='+encodeURIComponent(row.name), window.location.origin).href].filter(Boolean).join(' · ')
  const cells: { label: string; value: ReactNode; toneClass?: string }[] = [
    { label: '5 日', value: <PriceChange value={row.periods?.d5} /> },
    { label: '20 日', value: <PriceChange value={row.periods?.d20} /> },
    { label: '60 日', value: <PriceChange value={row.periods?.d60} /> },
    { label: '年初至今', value: <PriceChange value={row.periods?.ytd} /> },
    { label: '主力 5 日', value: `${signed(toYi(row.mainInflow5dYuan), 1)} 亿`, toneClass: tone(row.mainInflow5dYuan) },
    { label: '主力 20 日', value: `${signed(toYi(row.mainInflow20dYuan), 1)} 亿`, toneClass: tone(row.mainInflow20dYuan) },
    { label: '全部资金净额', value: `${signed(toYi(row.netInflowYuan), 1)} 亿`, toneClass: tone(row.netInflowYuan) },
    { label: '换手率', value: row.turnover === null ? EMPTY : `${num(row.turnover, 2)}%` },
    {
      label: '板块内涨跌',
      value: row.upCount === null || row.totalCount === null ? EMPTY : `${num(row.upCount, 0)} / ${num(row.totalCount, 0)}`,
    },
  ]

  return (
    <div className="border-t border-border/60 bg-muted/25 px-4 py-3">
      <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1.5">
        {cells.map(cell => (
          <div key={cell.label} className="flex items-baseline gap-1.5">
            <span className="text-xs text-muted-foreground">{cell.label}</span>
            <span className={cn('figure text-sm font-medium', cell.toneClass)}>{cell.value}</span>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs text-muted-foreground">关联基金</span>
        {row.relatedFunds.length === 0 ? <span className="text-xs text-muted-foreground">{EMPTY}</span> : (
          row.relatedFunds.map(fund => (
            <DetailLink key={fund.code} to="/fund/$code" params={{ code: fund.code }} className="text-xs hover:text-primary">
              {fund.name}
            </DetailLink>
          ))
        )}
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xs text-muted-foreground">关联资讯</span>
        {relatedNews.length === 0 ? <span className="text-xs text-muted-foreground">{EMPTY}</span> : (
          relatedNews.map(news => (
            <Link key={news.id} to="/account" search={{create:true, news:news.id, subject:[news.title,news.publishedAt,'板块关联资讯'].filter(Boolean).join(' · ')}} className="max-w-[300px] truncate text-xs hover:underline" title={news.title}>{news.title} · 引用</Link>
          ))
        )}
      </div>

      <p className="mt-2 text-xs text-muted-foreground/70">{relatedFundBasis}</p>
      {tradeTime && <Link to="/account" search={{create:true, marketCitation:citation, fund:row.relatedFunds.filter(f=>f.self).length===1 ? row.relatedFunds.find(f=>f.self)?.code : undefined}} className="mt-2 inline-block text-sm text-primary">引用板块快照到需求</Link>}
    </div>
  )
}

/** 主题热点：热度条 + 驱动事件 + 相关基金
 *
 * 热度列拆成「条」和「读数」两个槽位：条定宽 88px，读数定宽 36px 右对齐。
 * 数值列必须有一个不动的锚点，否则读数随位数自己变宽，整列既没左缘也没右缘。
 */
const themeColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'name',
    header: '主题',
    width: proportional(1, { minWidth: 140 }),
    renderCell: row => <span className="font-medium">{String(row.name)}</span>,
  },
  {
    key: 'heat',
    header: '热度',
    width: pixel(176),
    renderCell: row => (
      <span className="flex items-center gap-2">
        {row.heat != null && <ValueBar label="热度" value={Number(row.heat)} max={100} className="w-20 shrink-0"/>}
        <span className="figure w-9 shrink-0 text-right text-sm text-muted-foreground">{num(row.heat as number | null, 0)}</span>
      </span>
    ),
  },
  {
    key: 'changePct',
    header: '板块涨跌',
    align: 'end',
    width: pixel(112),
    renderCell: row => <PriceChange value={row.changePct as number | null} className="figure" />,
  },
  {
    key: 'driver',
    header: '驱动事件',
    width: pixel(440),
    renderCell: row => {
      const driver = row.driver as { id: string; title: string; publishedAt: string | null } | null
      return driver ? <Link to="/account" search={{create:true,news:driver.id, subject:[row.name,driver.title,driver.publishedAt,'主题热点'].filter(Boolean).join(' · ')}}
        className="block max-w-[420px] truncate text-xs text-primary" title={driver.title}>{driver.title} · 引用</Link> : EMPTY
    },
  },
  {
    key: 'funds',
    header: '相关基金',
    width: pixel(196),
    renderCell: row => {
      const funds = row.relatedFunds as FundRef[]
      return <FundLinks funds={funds} total={funds.length} maxWidth="max-w-[136px]" max={1} />
    },
  },
  {
    key: 'pick',
    header: <span className="sr-only">选题</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => {
      const driver = row.driver as { title: string } | null
      return (
        <PickButton
          pick={{
            key: `market:theme:${String(row.name)}`,
            code: '',
            name: String(row.name),
            source: 'market',
            note: `热度 ${num(row.heat as number | null, 0)} · ${driver?.title ?? '近 7 天无相关资讯'}`,
            at: TODAY,
          }}
        />
      )
    },
  },
]

function ThemeBoard() {
  const query = useThemes(20)
  const data = query.data

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <DataTablePanel
        fill
        title="主题热点"
      >
        {query.isPending ? <PanelState kind="loading" /> : null}
        {query.isError ? <PanelState kind="error" onRetry={() => void query.refetch()} /> : null}
        {data && data.rows.length === 0 ? (
          <DataPlaceholder />
        ) : null}
        {data && data.rows.length > 0 ? (
          <WindowedTable
            aria-label="主题热点"
            data={data.rows as unknown as AstryxRow[]}
            columns={themeColumns}
            idKey="name"
            density="compact"
            dividers="rows"
            hasHover
            textOverflow="truncate"
            className="sticky-first min-w-[1040px] text-sm"
            style={{ minWidth: 1040 }}
          />
        ) : null}
      </DataTablePanel>
    </section>
  )
}

const NEWS_SPANS = [
  { value: 7, label: '7 天' },
  { value: 30, label: '30 天' },
] as const

const NEWS_CHANNELS = [
  { value: 'media', label: '快讯' },
  { value: 'announce', label: '公告' },
] as const

/** 财经资讯：渠道 / 关键词 / 标签 / 时间四段筛选，点标题展开正文与关联基金 */
function NewsBoard() {
  const search = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const [openId, setOpenId] = useState<string | null>(null)
  const channel = search.newsChannel === 'announce' ? 'announce' : 'media'
  // 公告入库时没有行业标注，切到公告就把标签条件清掉，否则会「筛出零条」看起来像坏了
  const tag = channel === 'announce' ? '全部' : (search.newsTag ?? '全部')
  const span = search.newsSpan ?? 30

  const tags = useNewsTags(span)
  const query = useMarketNews({ keyword: search.q, tag: tag === '全部' ? undefined : tag, span, channel })
  const rows = query.data?.pages.flatMap(page => page.rows) ?? []
  const total = query.data?.pages[0]?.total ?? 0

  const setFilter = (patch: Partial<{ q?: string; newsTag?: string; newsSpan?: number; newsChannel?: 'announce' }>) =>
    void navigate({ search: old => ({ ...old, ...patch }), replace: true, resetScroll: false })

  return (
    <section className="flex min-h-0 flex-1 flex-col pt-3 pb-6">
      <div className="flex flex-wrap items-center gap-3 py-2.5">
        <Segmented
          value={channel}
          options={NEWS_CHANNELS as unknown as { value: string; label: string }[]}
          onChange={value => setFilter({ newsChannel: value === 'media' ? undefined : 'announce', newsTag: undefined })}
        />
        <KeywordInput
          label="搜索财经资讯"
          isLabelHidden
          size="sm"
          width={210}
          value={search.q ?? ''}
          placeholder="搜标题或摘要"
          hasClear
          onSearch={value => setFilter({ q: value || undefined })}
        />
        {channel === 'media' ? (
          <FilterMenu
            label="标签"
            value={tag}
            defaultValue="全部"
            options={[{ value: '全部', label: '全部' }, ...(tags.data ?? []).map(item => ({ value: item.value, label: `${item.value} ${item.count}` }))]}
            onChange={value => setFilter({ newsTag: value === '全部' ? undefined : value })}
          />
        ) : null}
        <Segmented
          value={span}
          options={NEWS_SPANS as unknown as { value: number; label: string }[]}
          onChange={value => setFilter({ newsSpan: value === 30 ? undefined : value })}
        />
      </div>

      <ActiveFilters
        className="pb-3"
        items={[
          ...(channel === 'announce' ? [{ key: 'newsChannel', label: '渠道', value: '公告', onClear: () => setFilter({ newsChannel: undefined }) }] : []),
          ...(tag !== '全部' ? [{ key: 'newsTag', label: '标签', value: tag, onClear: () => setFilter({ newsTag: undefined }) }] : []),
          ...(search.q ? [{ key: 'q', label: '搜索', value: search.q, onClear: () => setFilter({ q: undefined }) }] : []),
          ...(span !== 30 ? [{ key: 'newsSpan', label: '时间', value: `${span} 天`, onClear: () => setFilter({ newsSpan: undefined }) }] : []),
        ]}
      />

      <DataTablePanel
        fill
        title={channel === 'announce' ? '上市公司公告' : '财经快讯'}
        meta={query.data && `${num(total, 0)} 条`}
      >
        {query.isPending ? (
          <div className="space-y-2 px-4 py-6" aria-busy="true">
            {Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-4 w-full" style={{ opacity: 1 - index * 0.1 }} />)}
          </div>
        ) : null}
        {query.isError ? (
          <div className="flex flex-col items-center gap-1.5 py-14 text-center">
            <div className="flex items-center gap-2">
              <span className="inline-block size-1.5 rounded-full bg-destructive" aria-hidden />
              <span className="text-sm">数据加载失败</span>
            </div>
            <Button label="重试" size="sm" variant="secondary" className="mt-1" icon={<RotateCw className="size-3.5" aria-hidden />} onClick={() => void query.refetch()} />
          </div>
        ) : null}
        {!query.isPending && !query.isError && rows.length === 0 ? (
          <DataPlaceholder />
        ) : null}
        {rows.length > 0 ? (
          <ul data-panel-scroll className="divide-y divide-border/60">
            {rows.map(item => (
              <NewsRow key={item.id} item={item} open={openId === item.id} onToggle={() => setOpenId(openId === item.id ? null : item.id)} />
            ))}
          </ul>
        ) : null}
        {query.hasNextPage ? (
          <div className="border-t border-border/60 py-2 text-center">
            <Button
              label={`加载更多（还有 ${num(total - rows.length, 0)} 条）`}
              variant="ghost"
              size="sm"
              isLoading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            />
          </div>
        ) : null}
      </DataTablePanel>
    </section>
  )
}

function NewsRow({ item, open, onToggle }: { item: MarketNewsRow; open: boolean; onToggle: () => void }) {
  /* 展开时才取正文：列表 50 条各带一份正文，等于把整屏流量翻十倍。
     正文接口失败时在这里就地给重试，不影响列表本身。 */
  const detail = useNewsDetail(open ? item.id : null)

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,140px)_minmax(0,92px)_32px] items-baseline gap-x-3 px-4 py-2.5 text-left transition-colors hover:bg-accent/40"
      >
        <span className="min-w-0 truncate text-sm">{item.title}</span>
        <span className="flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap">
          {item.tags.slice(0, 2).map(tag => (
            <span key={tag} className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{tag}</span>
          ))}
          {item.tags.length > 2 ? (
            <span className="shrink-0 text-xs text-muted-foreground" title={item.tags.join(' / ')}>+{item.tags.length - 2}</span>
          ) : null}
        </span>
        <span className="figure text-right text-xs text-muted-foreground">{item.publishedAt?.slice(5) ?? EMPTY}</span>
        <span className="text-right text-xs text-muted-foreground">{open ? '收起' : '正文'}</span>
      </button>
      {open ? (
        <div className="border-t border-border/60 bg-muted/25 px-4 py-3">
          {detail.isPending ? (
            <div className="space-y-1.5" aria-busy="true">
              <Skeleton className="h-3 w-[92%]" />
              <Skeleton className="h-3 w-[80%]" />
            </div>
          ) : null}
          {detail.isError ? (
            <div className="flex items-center gap-2">
              <span className="inline-block size-1.5 rounded-full bg-destructive" aria-hidden />
              <span className="text-xs">正文加载失败</span>
              <Button label="重试" variant="ghost" size="sm" onClick={() => void detail.refetch()} />
            </div>
          ) : null}
          <Link to="/account" search={{create:true,news:item.id,subject:[item.title,item.publishedAt,'财经资讯 · '+item.id].filter(Boolean).join(' · ')}}
            className="mb-2 inline-block text-sm text-primary">引用这条资讯到需求</Link>
          {detail.data?.paragraphs.map((paragraph, index) => (
            <p key={index} className="mb-1.5 max-w-[76ch] text-xs leading-[19px] text-muted-foreground last:mb-0">{paragraph}</p>
          ))}
          {detail.data && detail.data.relatedFunds.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-2">
              <span className="text-xs text-muted-foreground">相关基金</span>
              {detail.data.relatedFunds.map(fund => (
                <DetailLink key={fund.code} to="/fund/$code" params={{ code: fund.code }} className="text-xs hover:text-primary">
                  {fund.name}
                </DetailLink>
              ))}
            </div>
          ) : null}
          {detail.data?.paragraphs.length === 0 && <span className="text-xs text-muted-foreground">{EMPTY}</span>}
        </div>
      ) : null}
    </li>
  )
}

/** 基金赛道：按已收录基金聚合，treemap 与表格同口径
 *
 * 「本司」列 0 时写「空缺」而不是 0：这一列问的是「有没有覆盖」，
 * 0 会被读成「覆盖了但数量为零」。
 */
type TrackRowView = {
  theme: string
  total: number
  our: number
  peers: number
  avg: number | null
  best: { rankNo: number; rankCount: number } | null
}

const TRACK_SORTS = {
  theme: (row: TrackRowView) => row.theme,
  total: (row: TrackRowView) => row.total,
  our: (row: TrackRowView) => row.our,
  avg: (row: TrackRowView) => row.avg,
} as const

type TrackSortKey = keyof typeof TRACK_SORTS

const trackColumns: TableColumn<AstryxRow>[] = [
  {
    key: 'theme',
    header: '赛道',
    width: proportional(1.2, { minWidth: 160 }),
    sortable: true,
    renderCell: row => (
      <Link to="/peers" search={{ q: String(row.theme) }} className="font-medium transition-colors hover:text-primary">
        {String(row.theme)}
      </Link>
    ),
  },
  {
    key: 'total',
    header: unitHeader('收录', '只'),
    align: 'end',
    width: pixel(104),
    sortable: true,
    renderCell: row => <span className="figure">{num(row.total as number, 0)}</span>,
  },
  {
    key: 'our',
    header: unitHeader('本公司', '只'),
    align: 'end',
    width: pixel(92),
    sortable: true,
    renderCell: row => (
      <span className={cn('figure', Number(row.our) > 0 ? 'text-primary' : 'text-muted-foreground')}>
        {Number(row.our) > 0 ? num(row.our as number, 0) : '空缺'}
      </span>
    ),
  },
  {
    key: 'peers',
    header: unitHeader('同业', '只'),
    align: 'end',
    width: pixel(92),
    renderCell: row => <span className="figure text-muted-foreground">{num(row.peers as number, 0)}</span>,
  },
  {
    key: 'avg',
    header: '近 1 年平均',
    align: 'end',
    width: pixel(136),
    sortable: true,
    renderCell: row => <PriceChange value={row.avg as number | null} className="figure" />,
  },
  {
    key: 'best',
    header: '最好排名',
    align: 'end',
    width: pixel(132),
    renderCell: row => {
      const best = row.best as { rankNo: number; rankCount: number } | null
      return <span className={cn('figure text-sm', best ? 'text-muted-foreground' : 'text-muted-foreground/60')}>{best ? rank(best.rankNo, best.rankCount) : EMPTY}</span>
    },
  },
  {
    key: 'pick',
    header: <span className="sr-only">选题</span>,
    align: 'end',
    width: pixel(56),
    renderCell: row => (
      <PickButton
        pick={{
          key: `market:${String(row.theme)}`,
          code: '',
          name: String(row.theme),
          source: 'market',
          note: `赛道收录 ${num(row.total as number, 0)} 只，本公司 ${num(row.our as number, 0)} 只，近 1 年平均 ${row.avg === null ? EMPTY : pct(row.avg as number | null)}`,
          at: TODAY,
        }}
      />
    ),
  },
]

function FundTrack({ scope }: { scope: 'all' | 'our' | 'empty' }) {
  const search = useSearch({ from: '/_authenticated/market' })
  const navigate = useNavigate({ from: '/market' })
  const query = useTracks(scope)

  const rows: TrackRowView[] = (query.data?.rows ?? []).map(row => ({
    theme: row.theme,
    total: row.total,
    our: row.our,
    peers: row.peers,
    avg: row.avgReturn1y,
    best: row.bestRankNo !== null && row.bestRankCount !== null
      ? { rankNo: row.bestRankNo, rankCount: row.bestRankCount }
      : null,
  }))

  const { rows: sorted, sort } = useSort<TrackRowView, TrackSortKey>(rows, TRACK_SORTS, { key: 'total', dir: 'desc' }, {
    value: search.sort,
    onChange: value => void navigate({ search: old => ({ ...old, sort: value }), replace: true, resetScroll: false }),
  })
  /**
   * 行序仍由 useSort 按 URL sort=key:dir 排。点新列先降序，与原来的 SortTh 一致。
   */
  const sortPlugin = useTableSortable({
    sort: sort ? [{ sortKey: sort.key, direction: sort.dir === 'asc' ? 'ascending' : 'descending' }] : [],
    allowUnsortedState: false,
    onSortChange: (next: TableSortState) => {
      const key = next[0]?.sortKey
      if (key !== 'theme' && key !== 'total' && key !== 'our' && key !== 'avg') return
      const dir = sort?.key === key ? (next[0].direction === 'ascending' ? 'asc' : 'desc') : 'desc'
      void navigate({ search: old => ({ ...old, sort: `${key}:${dir}` }), replace: true, resetScroll: false })
    },
  })

  if (query.isPending) {
    return (
      <section className="pt-3 pb-12">
        <DataTablePanel title="赛道构成">
          <div className="space-y-2 p-4" aria-busy="true">
            {Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-4 w-full" />)}
          </div>
        </DataTablePanel>
      </section>
    )
  }
  if (query.isError) {
    return (
      <section className="pt-3 pb-12">
        <DataTablePanel title="赛道构成">
          <div className="flex flex-col items-center gap-2 py-14">
            <span className="text-sm">数据加载失败</span>
            <Button label="重试" size="sm" variant="secondary" icon={<RotateCw className="size-3.5" aria-hidden />} onClick={() => void query.refetch()} />
          </div>
        </DataTablePanel>
      </section>
    )
  }

  return (
    <section className="pt-3 pb-12">
      <DataTablePanel title="赛道构成" info="方块面积代表该赛道收录基金数。点击方块查看相关基金。">
        <div className="flex flex-col gap-3 p-4">
          <AnalyticalChart label="赛道构成" height={320} data={{kind:'treemap',root:{name:'赛道',children:sorted.map(row=>({
            id:row.theme,name:row.theme,value:row.total,color:row.our>0?'var(--primary)':'var(--muted-foreground)',
            detail:`本公司 ${num(row.our,0)} 只 · 同业 ${num(row.peers,0)} 只`,
          }))}}} onSelect={id=>void navigate({to:'/peers',search:{q:id,self:scope==='our'||undefined}})}/>
          <div className="flex flex-wrap gap-3" aria-label="本公司赛道覆盖图例">
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary before:size-2 before:rounded-sm before:bg-primary">本公司已覆盖</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary before:size-2 before:rounded-sm before:bg-muted-foreground">本公司空缺</span>
          </div>
        </div>
      </DataTablePanel>

      <div className="pt-4">
        <DataTablePanel
          title="板块与主题"
          meta={`${num(sorted.length, 0)} 个赛道`}
        >
          {sorted.length === 0 ? (
            <DataPlaceholder />
          ) : (
            <WindowedTable
              aria-label="板块与主题"
              data={sorted as unknown as AstryxRow[]}
              columns={trackColumns}
              idKey="theme"
              density="compact"
              dividers="rows"
              hasHover
              textOverflow="truncate"
              className="sticky-first min-w-[1040px] text-sm"
              style={{ minWidth: 1040 }}
              plugins={{ sort: sortPlugin }}
            />
          )}
        </DataTablePanel>
      </div>
    </section>
  )
}
