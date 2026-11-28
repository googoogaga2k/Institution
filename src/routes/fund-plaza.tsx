import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, MessagesSquare, Search, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ActiveFilters } from '@/components/active-filters'
import { CatalogFilterMatrix, type FilterMatrixRow } from '@/components/catalog-filter-matrix'
import { AddToCompare } from '@/components/compare-dock'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { FavoriteButton } from '@/components/favorite-button'
import { FilterMenu } from '@/components/filter-menu'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { KeywordInput } from '@/components/keyword-input'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataTablePanel, useEditableColumnSettings, type ColumnSettingOption } from '@/components/layout/data-page'
import { WindowedTable } from '@/components/layout/windowed-table'
import { TableRowsSkeleton } from '@/components/page-skeleton'
import { PlatformIcon, hasPlatformArtwork } from '@/components/platform-icon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { pixel, proportional, type TableColumn } from '@/components/ui/data-table'
import { Pagination } from '@/components/ui/pagination'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { InfoTip } from '@/components/ui/tooltip'
import { channelQueries, listedFunds } from '@/lib/channel-api'
import { contentApi, contentKeys } from '@/lib/content-api'
import { creatorApi, creatorKeys } from '@/lib/creator-api'
import { EMPTY, num, pct, rank, tone } from '@/lib/format'
import { peerApi, peerKeys, type PlazaFund } from '@/lib/peer-api'
const ANT_HOLDERS_BASIS = '蚂蚁财富持有快照的披露人数，以每只基金的统计日为准。'
const ANT_CONTENT_BASIS = '近 30 日关联该基金代码的蚂蚁财富达人内容及其采集阅读数。'
import { HolderAvatars } from './fund-holders'
import { isAntPlatform } from './fund-platform-trend'

const HOLDER_BANDS = [
  { value: '500w', label: '500 万及以上' }, { value: '100-500w', label: '100–500 万' },
  { value: '10-100w', label: '10–100 万' }, { value: 'under10w', label: '10 万以下' },
]
const READ_BANDS = [
  { value: '50w', label: '50 万及以上' }, { value: '10-50w', label: '10–50 万' },
  { value: 'under10w', label: '10 万以下' },
]
const MARKET_SORTS = [
  { value: 'antHolders', label: '持有人数' },
  { value: 'aum', label: '基金规模' },
  { value: 'return1y', label: '近一年收益率' },
  { value: 'changePct', label: '日涨跌幅' },
]
const EXPOSURE_FILTER = { kind: 'fund' }
const FUND_GROUPS = ['指数型', '混合型', '股票型', '债券型', '货币型', 'QDII', 'FOF', 'REITs', '商品型', '其他']

type AstryxRow = Record<string, unknown>
function asFund(row: AstryxRow) {
  return row as unknown as PlazaFund
}

function categoryGroup(category: string) {
  const prefix = category.trim().split(/[-－—]/, 1)[0].trim()
  return FUND_GROUPS.find(group => prefix.toUpperCase().startsWith(group.replace(/型$/, '').toUpperCase())) ?? '其他'
}

function count(value: number | null | undefined, unit: string) {
  if (value == null) return EMPTY
  return value >= 10000 ? num(value / 10000) + ' 万' : num(value, 0) + ' ' + unit
}

const FUND_COLUMN_OPTIONS: readonly ColumnSettingOption[] = [
  { key: 'fund', label: '基金名称 / 代码', locked: true },
  { key: 'company', label: '所属公司' },
  { key: 'platforms', label: '覆盖平台' },
  { key: 'holders', label: '持有人 / 持仓达人' },
  { key: 'operations', label: '运营浏览量 / 阅读 / 帖子' },
  { key: 'peak', label: '历史峰值' },
  { key: 'perf', label: '近1年收益 / 同类排名' },
  { key: 'actions', label: '操作', locked: true },
]

export function FundPlaza({ ownName, companies }: { ownName?: string; companies?: string[] }) {
  const search = useSearch({ from: '/_authenticated/peers' }) as {
    q?: string; category?: string; platform?: string; holderBand?: string; readBand?: string; company?: string; sort?: string; page?: number
  }
  const navigate = useNavigate({ from: '/peers' })
  const [companyQuery, setCompanyQuery] = useState('')
  const colSettings = useEditableColumnSettings('fund-plaza-table', FUND_COLUMN_OPTIONS)

  const update = (patch: Record<string, unknown>) => void navigate({
    search: (old: Record<string, unknown>) => ({ ...old, page: undefined, ...patch }) as never,
    replace: true,
    resetScroll: false,
  })

  const exposures = useQuery({
    queryKey: contentKeys.exposures(EXPOSURE_FILTER),
    queryFn: ({ signal }) => contentApi.exposures(EXPOSURE_FILTER, signal),
    staleTime: 60_000,
  })

  const [sortKey, sortDirection] = (search.sort ?? '').split(':')
  const sortKeys = [...MARKET_SORTS.map(option => option.value), 'antPosts', 'antReads']
  const defaultSortKey = search.readBand ? 'antReads' : 'antHolders'
  const sort = sortKeys.includes(sortKey) && (sortDirection === 'asc' || sortDirection === 'desc')
    ? { key: sortKey, dir: sortDirection }
    : { key: defaultSortKey, dir: 'desc' }

  const filters = {
    ...search,
    sort: `${sort.key}:${sort.dir}`,
    pageNum: (search.page ?? 0) + 1,
  }

  const query = useQuery({
    queryKey: peerKeys.plaza(filters),
    queryFn: ({ signal }) => peerApi.plaza(filters, signal),
    placeholderData: keepPreviousData,
  })
  const { data } = query
  const ready = data !== undefined && !query.isPlaceholderData
  const codes = [...new Set(data?.rows.map(fund => fund.code) ?? [])].sort()

  const holders = useQuery({
    queryKey: creatorKeys.fundHolders(codes),
    queryFn: ({ signal }) => creatorApi.fundHolders(codes, signal),
    enabled: ready && codes.length > 0,
    staleTime: 60_000,
  })
  const trends = useQuery({
    queryKey: peerKeys.platformTrends(codes),
    queryFn: ({ signal }) => peerApi.platformTrends(codes, signal),
    enabled: ready && codes.length > 0,
    staleTime: 60_000,
  })
  const boards = useQuery(channelQueries.boards({ channel: 'ant_wealth' }))
  const listed = useMemo(() => listedFunds(boards.data?.rows ?? []), [boards.data])

  const showContent = (exposures.data?.funds ?? []).some(fund => fund.posts != null || fund.reads != null)
    || (data?.rows ?? []).some(fund => fund.antPosts != null || fund.antReads != null)
  const showReadFilter = Boolean(search.readBand) || (exposures.data?.funds ?? []).some(fund => fund.reads != null)
    || (data?.rows ?? []).some(fund => fund.antReads != null)

  const sortOptions = [
    ...MARKET_SORTS,
    ...(showContent || sort.key === 'antPosts' ? [{ value: 'antPosts', label: '近 30 日内容' }] : []),
    ...(showReadFilter || sort.key === 'antReads' ? [{ value: 'antReads', label: '近 30 日阅读' }] : []),
  ]
  const writeSort = (key: string, ascending = false) =>
    update({ sort: `${key}:${ascending ? 'asc' : 'desc'}` })

  const rawCategories = data?.categories ?? []
  const selectedTypes = search.category?.split(',') ?? []
  const categoryGroups = FUND_GROUPS.map(group => ({
    value: group, label: group, types: rawCategories.filter(type => categoryGroup(type) === group),
  })).filter(group => group.types.length > 0)
  const activeGroups = categoryGroups.filter(group => group.types.some(type => selectedTypes.includes(type)))

  const setGroups = (nextGroups: string[]) => {
    const next = nextGroups.flatMap(name => {
      const group = categoryGroups.find(item => item.value === name)
      if (!group) return []
      const chosen = group.types.filter(type => selectedTypes.includes(type))
      return chosen.length ? chosen : group.types
    })
    update({ category: next.join(',') || undefined })
  }

  const platforms = (data?.platforms ?? []).toSorted((a, b) => Number(hasPlatformArtwork(b.name)) - Number(hasPlatformArtwork(a.name)))
  const selectedPlatforms = search.platform?.split(',').filter(Boolean) ?? []
  const allCompanies = companies ?? data?.companies ?? []
  const selectedCompanies = search.company?.split(',').filter(Boolean) ?? []

  function chooseCompanies(names: string[]) {
    update({ company: names.toSorted().join(',') || undefined, q: undefined })
  }

  const clear = () => update({
    q: undefined,
    company: undefined,
    category: undefined,
    holderBand: undefined,
    readBand: undefined,
    self: undefined,
    platform: undefined,
  })

  const selectedChips = [
    ...activeGroups.map(group => {
      const chosen = group.types.filter(type => selectedTypes.includes(type))
      return {
        key: 'category' + group.value,
        label: '类型',
        value: chosen.length === group.types.length ? group.label : chosen.join('、'),
        onClear: () => update({ category: selectedTypes.filter(type => !group.types.includes(type)).join(',') || undefined }),
      }
    }),
    ...selectedPlatforms.map(id => ({
      key: 'platform-' + id,
      label: '平台',
      value: platforms.find(p => p.id === id)?.name ?? id,
      onClear: () => update({ platform: selectedPlatforms.filter(p => p !== id).join(',') || undefined }),
    })),
    ...selectedCompanies.map(name => ({
      key: 'company-' + name,
      label: '公司',
      value: name,
      onClear: () => chooseCompanies(selectedCompanies.filter(c => c !== name)),
    })),
    ...(['q', 'holderBand', 'readBand'] as const).flatMap(key => {
      const value = search[key]
      if (!value) return []
      const items = key === 'q' ? [value] : value.split(',')
      return items.map(v => ({
        key: key + v,
        label: ({ q: '搜索', holderBand: '持有人', readBand: '帖子阅读' })[key],
        value: [...HOLDER_BANDS, ...READ_BANDS].find(o => o.value === v)?.label ?? v,
        onClear: () => update({ [key]: items.filter(i => i !== v).join(',') || undefined }),
      }))
    }),
  ]

  // 公司顺序固定为「本公司 + 后端返回顺序」，选中项只追加在末尾，避免选中后位置跳动
  const companyOrder = [...new Set([...(ownName ? [ownName] : []), ...allCompanies])]
  const highlightedCompanies = [...new Set([...companyOrder.slice(0, 8), ...selectedCompanies])]
  const extraCompanies = allCompanies.filter(c => c.toLowerCase().includes(companyQuery.trim().toLowerCase()))

  const matrixRows: FilterMatrixRow[] = [
    {
      kind: 'chips',
      key: 'fund-category',
      label: '基金类型',
      allLabel: '全部',
      options: categoryGroups.map(g => ({ value: g.value, label: g.label })),
      selected: activeGroups.map(g => g.value),
      onChange: setGroups,
    },
    {
      kind: 'chips',
      key: 'fund-platform',
      label: '覆盖平台',
      allLabel: '全部',
      options: platforms.map(p => ({
        value: p.id,
        label: p.name,
        icon: <PlatformIcon name={p.name} />,
      })),
      selected: selectedPlatforms,
      onChange: next => update({ platform: next.join(',') || undefined }),
    },
    {
      kind: 'chips',
      key: 'fund-company',
      label: '基金公司',
      allLabel: '全市场',
      options: [
        ...(ownName ? [{ value: ownName, label: '本公司', icon: <FundCompanyIdentity name={ownName} /> }] : []),
        ...highlightedCompanies
          .filter(c => c !== ownName)
          .map(c => ({ value: c, label: c, icon: <FundCompanyIdentity name={c} /> })),
      ],
      selected: selectedCompanies,
      onChange: next => chooseCompanies(next),
          trailing: allCompanies.length > 8 ? (
            <Popover>
              <PopoverTrigger>
                <button
                  type="button"
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-ink-secondary hover:bg-muted hover:text-foreground"
                >
                  <Search size={12} aria-hidden /> 更多公司
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-60 p-2">
                <input
                  type="text"
                  placeholder="搜索基金公司"
                  value={companyQuery}
                  onChange={e => setCompanyQuery(e.currentTarget.value)}
                  className="mb-1.5 h-8 w-full rounded-md border border-border bg-muted/40 px-2.5 text-xs outline-none focus:border-ring"
                />
                <div className="max-h-52 space-y-0.5 overflow-y-auto">
                  {extraCompanies.map(name => {
                    const active = selectedCompanies.includes(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => chooseCompanies(active ? selectedCompanies.filter(c => c !== name) : [...selectedCompanies, name])}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
                      >
                        <FundCompanyIdentity name={name} />
                        <span className="min-w-0 flex-1 truncate">{name}</span>
                        {active && <span className="text-primary font-semibold">✓</span>}
                      </button>
                    )
                  })}
                  {extraCompanies.length === 0 && <p className="py-3 text-center text-xs text-ink-tertiary">无匹配公司</p>}
                </div>
              </PopoverContent>
            </Popover>
          ) : undefined,
        },
    {
      kind: 'controls',
      key: 'fund-metrics',
      label: '运营与区间',
      controls: [
        {
          key: 'holders',
          node: (
            <FilterMenu
              label="持有人规模"
              variant="input"
              width={152}
              compactValue
              value={search.holderBand ?? ''}
              options={[{ value: '', label: '持有人不限' }, ...HOLDER_BANDS]}
              onChange={v => update({ holderBand: v || undefined })}
            />
          ),
        },
        ...(showReadFilter
          ? [{
              key: 'reads',
              node: (
                <FilterMenu
                  label="帖子阅读"
                  variant="input"
                  width={152}
                  compactValue
                  value={search.readBand ?? ''}
                  options={[{ value: '', label: '阅读不限' }, ...READ_BANDS]}
                  onChange={v => update({ readBand: v || undefined })}
                />
              ),
            }]
          : []),
        {
          key: 'sort',
          node: (
            <div className="inline-flex items-center gap-1">
              <FilterMenu
                label="排序"
                variant="input"
                value={sort.key}
                defaultValue={defaultSortKey}
                width={154}
                options={sortOptions}
                compactValue
                onChange={k => writeSort(k || defaultSortKey)}
              />
              <button
                type="button"
                aria-label={sort.dir === 'asc' ? '当前升序，点击切换降序' : '当前降序，点击切换升序'}
                onClick={() => writeSort(sort.key, sort.dir !== 'asc')}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-card px-2 text-xs text-ink-secondary hover:bg-muted hover:text-foreground"
              >
                {sort.dir === 'asc' ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />}
                {sort.dir === 'asc' ? '升序' : '降序'}
              </button>
            </div>
          ),
        },
        {
          key: 'info',
          node: <InfoTip size="xsm" label="平台数据口径" content={ANT_HOLDERS_BASIS + ' ' + ANT_CONTENT_BASIS} />,
        },
      ],
      trailing: (
        <>
          <KeywordInput
            label="搜索基金"
            isLabelHidden
            size="sm"
            width={180}
            value={search.q ?? ''}
            placeholder="基金名称 / 6位代码"
            hasClear
            onSearch={q => update({ q: q || undefined })}
          />
          {selectedChips.length > 0 && (
            <Button label="重置" variant="ghost" size="sm" onClick={clear} />
          )}
        </>
      ),
    },
  ]

  const allColumns: TableColumn<AstryxRow>[] = [
    {
      key: 'fund',
      header: '基金名称 / 代码 / 类型',
      width: pixel(236),
      minResizeWidth: 156,
      renderCell: row => {
        const fund = asFund(row)
        const name = fund.name || fund.code
        return (
          <div className="min-w-0 py-0.5">
            <div className="flex min-w-0 items-center gap-1.5">
              <DetailLink
                to="/fund/$code"
                params={{ code: fund.code }}
                title={name}
                className="truncate text-sm font-semibold text-foreground hover:text-primary hover:underline"
              >
                {name}
              </DetailLink>
              {fund.isUs && <Badge size="sm" variant="amber" label="本公司" />}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-tertiary">
              <span className="font-mono">{fund.code}</span>
              {fund.category && <span className="truncate">· {fund.category}</span>}
            </div>
          </div>
        )
      },
    },
    {
      key: 'company',
      header: '所属公司',
      width: pixel(140),
      renderCell: row => {
        const fund = asFund(row)
        if (!fund.company) return <span className="text-ink-tertiary">{EMPTY}</span>
        return (
          <DetailLink
            to="/company/$owner"
            params={{ owner: fund.company }}
            className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs font-medium text-foreground/85 hover:text-primary hover:underline"
          >
            <FundCompanyIdentity name={fund.company} />
          </DetailLink>
        )
      },
    },
    {
      key: 'platforms',
      header: '覆盖平台',
      width: pixel(116),
      renderCell: row => {
        const fund = asFund(row)
        const observations = trends.data?.rows.filter(r => r.code === fund.code) ?? []
        const antObserved = fund.antHolders != null || fund.antPosts != null || fund.antReads != null || listed.has(fund.code)
        const observed = platforms.filter(p => (isAntPlatform(p) && antObserved) || observations.some(o => o.platformId === p.id))
        if (!observed.length) return <span className="text-ink-tertiary">{EMPTY}</span>
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {observed.map(p => (
              <span key={p.id} title={p.name} role="img" aria-label={p.name}>
                <PlatformIcon name={p.name} />
              </span>
            ))}
          </div>
        )
      },
    },
    {
      key: 'holders',
      header: '持有人 / 自选 / 持仓达人',
      align: 'end',
      width: pixel(168),
      renderCell: row => {
        const fund = asFund(row)
        const name = fund.name || fund.code
        const fundHolders = holders.data?.[fund.code] ?? []
        return (
          <div className="flex flex-col items-end">
            <span className="tabular text-sm font-semibold text-foreground">{count(fund.antHolders, '人')}</span>
            <span className="tabular text-[11px] text-ink-tertiary">自选 {count(fund.subscriptionUserCnt, '人')}</span>
            {fundHolders.length > 0 ? (
              <HolderAvatars rows={fundHolders} fundName={name} code={fund.code} />
            ) : (
              <span className="text-[11px] text-ink-tertiary">{fund.isUs ? '暂无达人持仓' : '同业不披露'}</span>
            )}
          </div>
        )
      },
    },
    {
      key: 'operations',
      header: '周浏览人数 / 阅读 / 帖子',
      align: 'end',
      width: pixel(172),
      renderCell: row => {
        const fund = asFund(row)
        return (
          <div className="tabular text-right text-xs">
            <div className="text-foreground">
              浏览 <strong className="font-semibold">{count(fund.visitWeekUserCnt, '人')}</strong> · 阅读 {count(fund.antReads, '次')}
            </div>
            <div className="mt-0.5 text-ink-tertiary">30日帖子 {count(fund.antPosts, '篇')}</div>
          </div>
        )
      },
    },
    {
      key: 'peak',
      header: '历史峰值 / 榜单',
      width: pixel(156),
      renderCell: row => {
        const fund = asFund(row)
        const board = listed.get(fund.code)
        if (!board) return <span className="text-xs text-ink-tertiary">未入榜单快照</span>
        return (
          <Link
            to="/channels"
            search={{ channel: 'ant_wealth', fund: fund.code, board: board.bestBoard, date: boards.data?.statDate ?? undefined }}
            className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-sm text-xs text-foreground/80 hover:text-primary hover:underline"
          >
            <Trophy size={12} aria-hidden className="shrink-0 text-pending-foreground" />
            <span className="truncate">{board.bestBoardName} · 第 {board.best} 名</span>
          </Link>
        )
      },
    },
    {
      key: 'perf',
      header: '近1年收益 / 同类排名',
      align: 'end',
      width: pixel(152),
      renderCell: row => {
        const fund = asFund(row)
        const retVal = fund.return1y == null ? null : Number(fund.return1y)
        return (
          <div className="tabular text-right text-xs">
            <div className={retVal == null ? 'font-medium text-ink-tertiary' : `font-semibold ${tone(retVal)}`}>
              {retVal == null ? EMPTY : pct(retVal)}
            </div>
            <div className="mt-0.5 text-ink-tertiary">{rank(fund.rankNo, fund.rankCount)}</div>
          </div>
        )
      },
    },
    {
      key: 'actions',
      header: '操作',
      align: 'end',
      width: proportional(1, { minWidth: 176 }),
      minResizeWidth: 176,
      renderCell: row => {
        const fund = asFund(row)
        const name = fund.name || fund.code
        return (
          <div className="flex items-center justify-end gap-1.5">
            <FavoriteButton kind="fund" id={fund.code} name={name} sub={fund.code} className="rounded-md!" />
            <AddToCompare kind="fund" id={fund.code} name={name} sub={fund.code} />
            <Link
              to="/sentiment"
              search={{ view: 'product', fundCode: fund.code }}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-xs text-ink-secondary transition-colors hover:border-primary/40 hover:text-primary"
            >
              <MessagesSquare size={12} aria-hidden /> 舆情
            </Link>
          </div>
        )
      },
    },
  ]

  const visibleColumns = allColumns.filter(c => !colSettings.hiddenKeys.has(c.key))

  return (
    <section aria-label={'基金广场'} className="flex min-w-0 flex-col gap-4">
      <CatalogFilterMatrix
        ariaLabel={'基金广场筛选'}
        rows={matrixRows}
        footer={
          selectedChips.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <ActiveFilters items={selectedChips} />
            </div>
          ) : undefined
        }
      />

      <DataTablePanel
        title={'基金广场列表'}
        meta={ready ? `共 ${data.total} 只产品` : undefined}
        columnSettings={colSettings.settings}
      >
        {query.isError ? (
          <div className="p-4">
            <PanelFeedback title="基金数据加载失败" onRetry={() => void query.refetch()} />
          </div>
        ) : !ready ? (
          <div className="p-4">
            <TableRowsSkeleton rows={8} />
          </div>
        ) : !data.rows.length ? (
          <div className="py-12">
            <DataPlaceholder title="没有符合当前筛选条件的基金" />
          </div>
        ) : (
          <>
            <WindowedTable
              aria-label={'基金广场明细表'}
              data={data.rows as unknown as AstryxRow[]}
              columns={visibleColumns}
              columnLayout={colSettings.tableLayout}
              idKey={row => asFund(row).code}
              density="compact"
              rowHeight={58}
              dividers="rows"
              hasHover
              textOverflow="truncate"
              className="sticky-first text-sm"
            />
            {data.total > data.pageSize && (
              <div className="flex justify-end border-t border-border px-4 py-3">
                <Pagination
                  label="基金分页"
                  variant="pages"
                  size="sm"
                  page={data.page}
                  pageSize={data.pageSize}
                  totalItems={data.total}
                  onChange={n => update({ page: n - 1 || undefined })}
                />
              </div>
            )}
          </>
        )}
      </DataTablePanel>
    </section>
  )
}
