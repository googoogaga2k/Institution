import { overlaySize } from '@/components/layout/overlay-size'
import { Filter } from 'lucide-react'
import { CatalogFilterMatrix, type FilterMatrixRow } from '@/components/catalog-filter-matrix'
import { CreatorInsightStrip, FeaturedCreators } from './creator-discovery'
import { creatorContentSignals, discoveryStats, type CreatorContentSignal } from './creator-discovery-data'
import { CreatorPlatformBoards } from './creator-platform-boards'
import { PlatformIcon } from '@/components/platform-icon'
import { CreatorCards, CreatorSort } from './creator-cards'
import {
  CREATOR_ATTRIBUTES, CREATOR_FAN_BANDS, CREATOR_RATING_FILTERS,
  CREATOR_RATING_LABELS, CREATOR_RISK_FILTERS, CREATOR_RISK_LABELS,
  creatorAttributeLabel, creatorStylesLabel, creatorDisplayName,
} from '@/lib/creator-labels'
import { CompareDock } from '@/components/compare-dock'
import { session } from '@/lib/session'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { FilterMenu } from '@/components/filter-menu'
import { Segmented } from '@/components/segmented'
import { EMPTY, num as formatNumber } from '@/lib/format'
import { productOptionQuery } from '@/lib/requirement-api'
import { WindowedTable } from '@/components/layout/windowed-table'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useRef, useState } from 'react'
import {
  pixel,
  proportional,
  useTableSortable,
  type TableColumn,
  type TablePlugin,
  type TableSortState,
} from '@/components/ui/data-table'
import { PersonAvatar } from '@/components/person-avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Pagination } from '@/components/ui/pagination'
import { RiskBadge, Token } from '@/components/ui/badge'
import { Tooltip } from '@/components/ui/tooltip'
import { KeywordInput } from '@/components/keyword-input'
import { PageContent } from '@/components/layout/app-shell'
import { ColumnSettingsControl, dataTableLink, PageHeading, useEditableColumnSettings } from '@/components/layout/data-page'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Amount } from '@/components/metric-strip'
import { PlazaCardsSkeleton, TableRowsSkeleton } from '@/components/page-skeleton'
import { creatorApi, creatorKeys, type Amount as ApiAmount, type Candidate, type CreatorDirectoryEntry, type CreatorRow } from '@/lib/creator-api'
import { INFLOW, OUTFLOW } from '@/lib/tone'
import type { SortState } from '@/lib/sort'
import { cn } from '@/lib/utils'
import { CreatorActivityCell } from './creator-feed'
import { EVALUATION_FILTERS, matchesCreatorEvaluation, useCreatorEvaluations, type EvaluationFilters } from '@/lib/creator-evaluation'
import { CreatorRiskLevel } from './creator-evaluation'
import {
  CreatorEvaluationFilters, EvaluationActions, EvaluationAudienceCell, EvaluationCooperationCell,
  EvaluationIntentCell, EvaluationPerformanceCell, evaluationFilterOptions,
} from './creator-evaluation-list'

const PERIODS = ([7, 30, 90] as const).map(value => ({ value, label: '近' + value + '天' }))
const RELATION_OPTIONS = [{ value: '', label: '全部动向' }, { value: 'buy', label: '有买入' }, { value: 'hold', label: '有持仓' }]

const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const FANS_OPTIONS = toOptions(CREATOR_FAN_BANDS)
const RATING_OPTIONS = toOptions(CREATOR_RATING_FILTERS)
const RISK_OPTIONS = toOptions(CREATOR_RISK_FILTERS)

const SORT_KEYS = ['fans', 'trades', 'net', 'latest', 'interactions'] as const
const DIRECTORY_PAGE_SIZE = 24
type SortKey = (typeof SORT_KEYS)[number]

/** Astryx Table 的行类型只能是 Record；渲染时再收回 CreatorRow。 */
type AstryxRow = Record<string, unknown>

function asCreator(row: AstryxRow) {
  return row as unknown as CreatorRow
}

/**
 * 面板要在内部纵向滚动。Astryx 默认 viewport 只横滚，换掉它并挂上 .table-scroll，
 * 让填满面板和溢出提示继续生效。
 */
const FILTER_KEYS = ['q', 'holdingFund', 'holdingOnly', 'candidateFund', 'candidateSignal', 'candidateAttr',
  'platform', 'style', 'fansBand', 'rating', 'risk', 'ownPositions', 'ownBuys', 'contentSignal', ...EVALUATION_FILTERS] as const
const CLEAR_FILTERS = Object.fromEntries(FILTER_KEYS.map(key => [key, undefined]))
type FilterKey = (typeof FILTER_KEYS)[number]
type SavedFilters = Partial<Record<Exclude<FilterKey, 'holdingOnly' | 'ownPositions' | 'ownBuys' | 'contentSignal' | keyof EvaluationFilters>, string>> & EvaluationFilters & {
  holdingOnly?: true
  ownPositions?: true
  ownBuys?: true
  contentSignal?: CreatorContentSignal
}
type SavedView = { id: string; name: string; filters: SavedFilters }

function readViews(key: string): SavedView[] {
  try {
    const result: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(result) ? result.flatMap(item => {
      if (typeof item?.id !== 'string' || typeof item.name !== 'string' || !item.filters) return []
      const filters = Object.fromEntries(FILTER_KEYS.map(field => [field, item.filters[field]])) as SavedFilters
      return [{ id: item.id, name: item.name, filters }]
    }) : []
  } catch {
    return []
  }
}

/** 后端 BigDecimal 下发字符串，统一归一化为数字 */
function num(value: ApiAmount | null): number | null {
  if (value === null || value === undefined) return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function HoldingFundsCell({ funds }: { funds: CreatorRow['holdingFunds'] }) {
  if (funds.length === 0) return <span className="text-xs text-ink-secondary">无观察持仓</span>
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {funds.slice(0, 2).map(fund => (
        <Tooltip key={fund.code} content={(fund.name ?? fund.code) + (fund.name ? ' · ' + fund.code : '')}>
          <DetailLink to="/fund/$code" params={{ code: fund.code }}
            className={dataTableLink + ' block truncate text-sm font-normal leading-5'}>{fund.name ?? fund.code}</DetailLink>
        </Tooltip>
      ))}
      <div className="flex items-center gap-2 text-xs tabular text-muted-foreground">
        {funds.length > 2 ? (
          <Popover>
            <PopoverTrigger>
              <button type="button" aria-label={'查看全部 ' + funds.length + ' 只持仓基金'}
                className={dataTableLink + ' cursor-pointer whitespace-nowrap'}>{'共 ' + funds.length + ' 只'}</button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[380px] p-3">
              <div className="mb-2 text-xs font-semibold text-foreground">全部持仓</div>
              <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto" aria-label="全部持仓基金">
                {funds.map(fund => (
                  <li key={fund.code} className="flex items-center gap-2">
                    <span className="shrink-0 text-xs text-ink-secondary tabular">{fund.code}</span>
                    <DetailLink to="/fund/$code" params={{ code: fund.code }} className={dataTableLink}>{fund.name ?? fund.code}</DetailLink>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        ) : <span>{'共 ' + funds.length + ' 只'}</span>}
      </div>
    </div>
  )
}

function CreatorProfileCell({ item }: { item: CreatorRow }) {
  const attr = creatorAttributeLabel(item.accountAttr)
  const styles = creatorStylesLabel(item.styleTags)
  if (!attr && styles === EMPTY) return <span className="text-xs text-ink-secondary">未标注</span>
  const tags = styles === EMPTY ? [] : styles.split('、')
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-xs text-ink-secondary">{[attr, tags[0]].filter(Boolean).join(' · ')}</span>
      {tags.length > 1 && <Tooltip content={styles}><span className="text-xs text-ink-secondary">+{tags.length - 1}</span></Tooltip>}
    </div>
  )
}

function CreatorAssessmentCell({ item }: { item: CreatorRow }) {
  const rating = item.assessment?.rating
  const risk = item.assessment?.risk as 'low' | 'medium' | 'high' | undefined
  if (!rating && !risk) return <span className="text-xs text-ink-secondary">暂无评级</span>
  return (
    <div className="flex flex-wrap items-center gap-1">
      {rating && CREATOR_RATING_LABELS[rating] && <Token size="sm" label={CREATOR_RATING_LABELS[rating]} variant="muted" />}
      {risk && CREATOR_RISK_LABELS[risk] && (
        risk === 'high' || risk === 'medium'
          ? <RiskBadge level={risk} label={CREATOR_RISK_LABELS[risk]} />
          : <Token size="sm" label={CREATOR_RISK_LABELS[risk]} variant="muted" />
      )}
    </div>
  )
}

function FundRelation({ candidate }: { candidate: Candidate }) {
  return (
    <div className="flex flex-col gap-0.5">
      {candidate.buys > 0 && <div className="flex items-center gap-1">
        <Token label={'买入 ' + candidate.buys + ' 笔'} color="red" size="sm" />
        <span className="text-xs text-ink-secondary tabular">{candidate.latestBuy}</span>
      </div>}
      {candidate.holdingDate && <div className="flex items-center gap-1">
        <Token label="有持仓" color="blue" size="sm" />
        <span className="text-xs text-ink-secondary tabular">{candidate.holdingDate}</span>
      </div>}
    </div>
  )
}

export function Creators() {
  const search = useSearch({ from: '/_authenticated/creators' })
  const navigate = useNavigate({ from: '/creators' })
  const keyword = search.q ?? ''
  const holdingFund = search.holdingFund ?? ''
  const holdingOnly = search.holdingOnly
  const update = (patch: Partial<typeof search>) => {
    void navigate({ search: old => ({ ...old, ...patch }), replace: true, resetScroll: false })
  }

  const [layout, setLayout] = useState<'cards' | 'table'>('table')
  const [pageSelection, setPageSelection] = useState({ key: '', page: 1 })
  const resultsRef = useRef<HTMLElement>(null)
  const span = search.contentDays ?? 7
  function jumpTo(section: HTMLElement | null) {
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  function showDirectory() {
    requestAnimationFrame(() => jumpTo(resultsRef.current))
  }
  const fundCode = search.candidateFund ?? ''
  const [sortKey, sortDir] = (search.sort ?? '').split(':')
  const sort: SortState<SortKey> | null =
    SORT_KEYS.includes(sortKey as SortKey) && (sortDir === 'asc' || sortDir === 'desc')
      ? { key: sortKey as SortKey, dir: sortDir }
      : null
  const displayedSort = sort ?? (fundCode ? null : { key: 'trades', dir: 'desc' })
  const sortPlugin = useTableSortable({
    sort: displayedSort ? [{ sortKey: displayedSort.key, direction: displayedSort.dir === 'asc' ? 'ascending' : 'descending' }] : [],
    allowUnsortedState: Boolean(fundCode) || displayedSort?.key !== 'trades',
    onSortChange: (next: TableSortState) => {
      const first = next[0]
      if (!first) {
        update({ sort: undefined })
        return
      }
      if (!SORT_KEYS.includes(first.sortKey as SortKey)) return
      const dir = first.direction === 'ascending' ? 'asc' : 'desc'
      update({ sort: first.sortKey + ':' + dir })
    },
  })
  const rowPlugin = useMemo<TablePlugin<AstryxRow>>(
    () => ({
      rowModel: 'flat',
      transformBodyRow(props, item) {
        return {
          ...props,
          htmlProps: {
            ...props.htmlProps,
            className: cn(props.htmlProps.className, 'cursor-pointer'),
            onClick: event => {
              if (event.target instanceof Element && event.target.closest('button, a, [role="dialog"]')) return
              void navigate({ to: '/creators/$creatorId', params: { creatorId: asCreator(item).id } })
            },
          },
        }
      },
    }),
    [navigate],
  )

  const apiSearch = {
    q: keyword || undefined,
    sort: sort && sort.key !== 'latest' && sort.key !== 'interactions' ? search.sort : undefined,
    holdingFund: holdingFund || undefined,
    holdingOnly,
    platform: search.platform,
    style: search.style,
    fansBand: search.fansBand,
    rating: search.rating,
    ownPositions: search.ownPositions, ownBuys: search.ownBuys, candidateAttr: search.candidateAttr,
  }
  const actor = session.get()?.account.id
  const query = useQuery({
    queryKey: ['creators', 'directory', actor, apiSearch],
    queryFn: ({ signal }) => creatorApi.directory(apiSearch, signal),
    placeholderData: keepPreviousData,
  })

  const evaluation = useCreatorEvaluations()
  const assessmentRows = evaluation.data?.rows
  const assessmentCatalog = evaluation.data?.catalog
  const assessmentMenus = useMemo(() => evaluationFilterOptions(assessmentCatalog, assessmentRows), [assessmentCatalog, assessmentRows])
  const assessmentFiltered = EVALUATION_FILTERS.some(key => Boolean(search[key])) || Boolean(search.risk)
  const products = useQuery({ ...productOptionQuery(actor), enabled: Boolean(actor) })
  const candidates = useQuery({
    queryKey: creatorKeys.candidates(fundCode),
    queryFn: ({ signal }) => creatorApi.candidates(fundCode, signal),
    enabled: Boolean(fundCode),
  })
  const candidateIndex = useMemo(
    () => new Map(candidates.data?.rows.map(row => [row.id, row])),
    [candidates.data],
  )
  const content = useQuery({
    queryKey: ['creators', 'content-activity', actor, span],
    queryFn: ({ signal }) => creatorApi.activity(span, signal),
    enabled: Boolean(actor),
  })
  const contentIndex = useMemo(() => new Map(Object.entries(content.data ?? {})), [content.data])
  const scopedEntries = (query.data?.rows ?? []).filter(row => {
    const read = assessmentRows?.[row.id]
    const risk = read ? read.risk : row.assessment?.risk
    if (search.risk && !search.risk.split(',').includes(risk ?? 'unmarked')) return false
    if (!matchesCreatorEvaluation(read, search)) return false
    if (!fundCode) return true
    const candidate = candidateIndex.get(row.id)
    return candidate && (!search.candidateSignal || search.candidateSignal.split(',').some(signal => signal === 'buy' ? candidate.buys > 0 : Boolean(candidate.holdingDate)))
  })
  const signal = search.contentSignal && creatorContentSignals[search.contentSignal]
  const entries = signal ? scopedEntries.filter(row => signal.matches(contentIndex.get(row.id))) : scopedEntries
  if (sort?.key === 'latest' || sort?.key === 'interactions') {
    const metric = (row: CreatorDirectoryEntry) => sort.key === 'latest'
      ? row.latestOperationDate == null ? undefined : Date.parse(row.latestOperationDate)
      : contentIndex.get(row.id)?.interactions
    entries.sort((left, right) => {
      const a = metric(left)
      const b = metric(right)
      if (a == null) return b == null ? 0 : 1
      if (b == null) return -1
      return sort.dir === 'asc' ? a - b : b - a
    })
  } else if (fundCode && !sort) {
    entries.sort((left, right) => (candidateIndex.get(right.id)?.buys ?? 0) - (candidateIndex.get(left.id)?.buys ?? 0))
  }
  const pending = query.isPending || Boolean(fundCode && candidates.isPending) || (assessmentFiltered && evaluation.isPending)

  const failed = query.isError || Boolean(fundCode && candidates.isError) || (assessmentFiltered && evaluation.isError)
  const indexReady = !pending && !failed && !query.isPlaceholderData
  const contentReady = indexReady && (scopedEntries.length === 0 || content.isSuccess)
  const resultsReady = indexReady && (!signal || contentReady)
  const stats = discoveryStats(scopedEntries, contentIndex)
  const rating = (row: CreatorDirectoryEntry) => row.assessment?.rating === 'top' ? 2 : row.assessment?.rating === 'quality' ? 1 : 0
  const heat = (row: CreatorDirectoryEntry) => contentIndex.get(row.id)?.interactions ?? -1
  const featuredEntries = entries.toSorted((a, b) =>
    heat(b) - heat(a) || rating(b) - rating(a) || Number(b.fans) - Number(a.fans)
  ).slice(0, 4)
  const pageKey = JSON.stringify([actor, search])
  const totalPages = Math.max(1, Math.ceil(entries.length / DIRECTORY_PAGE_SIZE))
  const page = pageSelection.key === pageKey ? Math.min(totalPages, pageSelection.page) : 1
  const pageIds = entries.slice((page - 1) * DIRECTORY_PAGE_SIZE, page * DIRECTORY_PAGE_SIZE).map(row => row.id)
  const directoryVersion = query.data?.version
  const pageDetails = useQuery({
    queryKey: ['creators', 'directory-page', actor, directoryVersion, holdingFund, pageIds],
    queryFn: ({ signal }) => creatorApi.directoryRows(pageIds, holdingFund, signal),
    enabled: resultsReady && pageIds.length > 0 && (sort?.key !== 'interactions' || !content.isPending),
  })
  const featuredIds = featuredEntries.map(row => row.id).filter(id => !pageIds.includes(id))
  const featuredDetails = useQuery({
    queryKey: ['creators', 'directory-featured', actor, directoryVersion, holdingFund, featuredIds],
    queryFn: ({ signal }) => creatorApi.directoryRows(featuredIds, holdingFund, signal),
    enabled: contentReady && featuredIds.length > 0,
  })
  const rows = pageDetails.isError ? [] : pageDetails.data ?? []
  const pageFeedback = pageDetails.isError
    ? <PanelFeedback title="达人明细加载失败" onRetry={() => void pageDetails.refetch()}/>
    : pageDetails.isPending ? (layout === 'cards' ? <PlazaCardsSkeleton/> : <TableRowsSkeleton/>) : undefined
  const detailsById = new Map([...rows, ...(featuredDetails.data ?? [])].map(row => [row.id, row]))
  const featured = featuredEntries.flatMap(entry => {
    const detail = detailsById.get(entry.id)
    return detail ? [detail] : []
  })
  const platformOptions = (query.data?.filterOptions?.platforms ?? [])
    .map(platform => ({ value: platform.id, label: platform.name }))
  const styleOptions = (query.data?.filterOptions?.styles ?? [])
    .map(style => ({ value: style, label: creatorStylesLabel(style) }))
    .filter(option => option.label !== EMPTY)
  const filterMenus = [
    { key: 'style', label: '赛道', width: 112, options: styleOptions },
    { key: 'fansBand', label: '粉丝', width: 120, options: FANS_OPTIONS },
    { key: 'rating', label: '评级', width: 112, options: RATING_OPTIONS },
    { key: 'risk', label: '风险', width: 112, options: RISK_OPTIONS },
  ] as const
  const fundOptions = (products.data ?? []).map(fund => ({ value: fund.code, label: (fund.productName ?? fund.code) + ' (' + fund.code + ')' }))
  const activeFilters = FILTER_KEYS.flatMap(key => {
    const value = search[key]
    if (!value) return []
    const menu = filterMenus.find(item => item.key === key) ??
      (key in assessmentMenus ? assessmentMenus[key as keyof typeof assessmentMenus] : undefined)
    const options = key === 'platform' ? platformOptions : key === 'candidateAttr' ? CREATOR_ATTRIBUTES : key === 'candidateSignal' ? RELATION_OPTIONS : menu?.options
    const name = options && String(value).split(',').map(v => options.find(option => option.value === v)?.label ?? v).join('、')
    const label = key === 'ownPositions' ? '仅看本公司持仓' : key === 'ownBuys' ? '近 30 日本公司确认买入' : key === 'holdingOnly' ? '仅看有持仓'
      : key === 'contentSignal' && signal ? signal.label
      : key === 'candidateFund' ? '关联 ' + value
      : key === 'holdingFund' ? '持仓 ' + value
      : key === 'q' ? '达人 ' + value
      : key === 'excludeHighRisk' ? '排除高风险'
      : menu ? menu.label + ' · ' + (name ?? value)
      : name ?? String(value)
    return [{ key, label, value }]
  })
  const viewsKey = 'lktc.institution.creator-views.' + (session.get()?.account.id ?? '')
  const [views, setViews] = useState(() => readViews(viewsKey))
  const [viewsOpen, setViewsOpen] = useState(false)
  function updateViews(next: SavedView[]) {
    setViews(next)
    try { localStorage.setItem(viewsKey, JSON.stringify(next)) } catch { /* 保留当次会话中的筛选。 */ }
  }
  function saveView() {
    if (!activeFilters.length) return
    const filters = Object.fromEntries(activeFilters.map(({ key, value }) => [key, value])) as SavedFilters
    const id = JSON.stringify(filters)
    if (views.some(view => view.id === id)) return
    const name = activeFilters.map(filter => filter.label).join(' · ')
    updateViews([...views, { id, name, filters }])
  }
  const columns = useMemo<TableColumn<AstryxRow>[]>(
    () => [
      {
        key: 'name',
        header: '达人信息',
        width: proportional(1.25, { minWidth: 192 }),
        minResizeWidth: 160,
        renderCell: row => {
          const item = asCreator(row)
          const name = creatorDisplayName(item.name, item.id)
          const evaluation = assessmentRows?.[item.id]
          const risk = evaluation ? evaluation.risk : item.assessment?.risk
          const styles = [...evaluation?.manual?.styles?.slice(0, 2) ?? [], evaluation?.manual?.team?.type].filter(Boolean).join(' · ')
          const platforms = item.platforms ?? []
          return (
            <div className="flex min-w-0 items-center gap-2">
              <PersonAvatar name={name} src={item.avatarUrl} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <DetailLink to="/creators/$creatorId" params={{ creatorId: item.id }} title={name}
                    className={cn(dataTableLink, 'block truncate text-sm font-semibold')}>{name}</DetailLink>
                  {(risk === 'high' || risk === 'medium' || risk === 'low') && <CreatorRiskLevel level={risk} />}
                </div>
                <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {platforms[0] && <PlatformIcon name={platforms[0].name} />}
                  <span className="truncate" title={styles || undefined}>{styles || EMPTY}</span>
                </div>
              </div>
            </div>
          )
        },
      },
      {
        key: 'audience', header: '粉丝画像', width: proportional(1.02, { minWidth: 138 }),
        renderCell: row => <EvaluationAudienceCell row={asCreator(row)} catalog={assessmentCatalog} evaluation={assessmentRows?.[asCreator(row).id]} />,
      },
      {
        key: 'performance', header: '实盘表现', width: proportional(1.12, { minWidth: 165 }),
        renderCell: row => <EvaluationPerformanceCell evaluation={assessmentRows?.[asCreator(row).id]} />,
      },
      {
        key: 'intent', header: '意向/看好板块', width: proportional(1.1, { minWidth: 144 }),
        renderCell: row => <EvaluationIntentCell catalog={assessmentCatalog} evaluation={assessmentRows?.[asCreator(row).id]} />,
      },
      {
        key: 'cooperation', header: '合作与转化', width: proportional(1.02, { minWidth: 139 }),
        renderCell: row => <EvaluationCooperationCell evaluation={assessmentRows?.[asCreator(row).id]} />,
      },
      {
        key: 'actions', header: '操作', width: pixel(132),
        renderCell: row => <EvaluationActions row={asCreator(row)} />,
      },
      {
        key: 'holdingFunds',
        header: '持仓基金',
        width: proportional(1, { minWidth: fundCode ? 150 : 172 }),
        renderCell: row => <HoldingFundsCell funds={asCreator(row).holdingFunds} />,
      },
      {
        key: 'latest',
        header: '最新实盘操作',
        sortable: true,
        width: proportional(1.5, { minWidth: fundCode ? 199 : 220 }),
        renderCell: row => {
          const item = asCreator(row)
          return item.latestOperation ? <CreatorActivityCell creatorId={item.id} operation={item.latestOperation} />
            : <DataPlaceholder size="compact" title="暂无实盘操作"/>
        },
      },
      {
        key: 'net',
        header: '净买入',
        align: 'end',
        width: pixel(102),
        sortable: true,
        renderCell: row => {
          const net = num(asCreator(row).net)
          return (
            <span className={cn('tabular font-medium', net !== null && net > 0 ? INFLOW : net !== null && net < 0 ? OUTFLOW : 'text-muted-foreground')}>
              {net === null ? EMPTY : <Amount value={net} signed />}
            </span>
          )
        },
      },
      ...(fundCode ? [{
        key: 'fundRelation',
        header: '基金关联',
        width: pixel(145),
        renderCell: (row: AstryxRow) => {
          const candidate = candidateIndex.get(asCreator(row).id)
          return candidate ? <FundRelation candidate={candidate} /> : EMPTY
        },
      }] : []),
      {
        key: 'profile',
        header: '属性 / 赛道',
        width: proportional(0.6, { minWidth: fundCode ? 98 : 112 }),
        renderCell: row => <CreatorProfileCell item={asCreator(row)} />,
      },
      {
        key: 'interactions',
        header: '已采集互动',
        width: pixel(96),
        align: 'end',
        sortable: true,
        renderCell: row => <span className="tabular">{formatNumber(contentIndex.get(asCreator(row).id)?.interactions, 0)}</span>,
      },
      {
        key: 'assessment',
        header: '评级 / 风险',
        width: pixel(126),
        renderCell: row => {
          const item = asCreator(row)
          const evaluation = assessmentRows?.[item.id]
          return <CreatorAssessmentCell item={evaluation ? { ...item, assessment: {
            rating: item.assessment?.rating ?? null, risk: evaluation.risk,
          } } : item} />
        },
      },
      {
        key: 'fans',
        header: '粉丝',
        align: 'end',
        width: pixel(72),
        sortable: true,
        renderCell: row => {
          const fans = asCreator(row).fans
          const value = fans == null ? null : Number(fans)
          if (value != null && value >= 10000) {
            return (
              <Tooltip content={formatNumber(value, 0) + ' 粉丝'}>
                <span className="tabular">{formatNumber(value / 10000, 1) + ' 万'}</span>
              </Tooltip>
            )
          }
          return <span className="tabular">{value == null ? EMPTY : formatNumber(value, 0)}</span>
        },
      },
      {
        key: 'trades',
        header: '交易笔数',
        align: 'end',
        width: pixel(86),
        sortable: true,
        renderCell: row => {
          const item = asCreator(row)
          return item.trades > 0 ? <DetailLink to="/creators/$creatorId" params={{ creatorId: item.id }}
            search={{ kind: 'ops', span: 30 }} aria-label={'查看 ' + item.trades + ' 笔交易明细'}
            className={dataTableLink + ' tabular'}>{item.trades}</DetailLink> : <span className="text-xs text-ink-secondary">{EMPTY}</span>
        },
      },
    ],
    [assessmentCatalog, assessmentRows, candidateIndex, fundCode, contentIndex],
  )

  const columnOptions = useMemo(() => [
    { key: 'name', label: '达人信息', locked: true },
    { key: 'audience', label: '粉丝画像' },
    { key: 'performance', label: '实盘表现' },
    { key: 'intent', label: '意向/看好板块' },
    { key: 'cooperation', label: '合作与转化' },
    { key: 'actions', label: '操作', locked: true },
    { key: 'holdingFunds', label: '持仓基金' },
    { key: 'latest', label: '最新实盘操作' },
    { key: 'net', label: '净买入' },
    ...(fundCode ? [{ key: 'fundRelation', label: '基金关联' }] : []),
    { key: 'profile', label: '属性 / 赛道' },
    { key: 'interactions', label: '已采集互动' },
    { key: 'assessment', label: '评级 / 风险' },
    { key: 'fans', label: '粉丝' },
    { key: 'trades', label: '交易笔数' },
  ], [fundCode])
  const colSettings = useEditableColumnSettings('creators-evaluation-directory', columnOptions,
    ['holdingFunds', 'latest', 'net', 'fundRelation', 'profile', 'interactions', 'assessment', 'fans', 'trades'])
  const visibleColumns = useMemo(
    () => columns.filter(col => !colSettings.hiddenKeys.has(col.key)),
    [columns, colSettings.hiddenKeys],
  )

  const matrixRows: FilterMatrixRow[] = [
    {
      kind: 'chips',
      key: 'creator-style',
      label: '达人赛道',
      allLabel: '全部',
      options: styleOptions.map(s => ({ value: s.value, label: s.label })),
      selected: search.style?.split(',').filter(Boolean) ?? [],
      onChange: next => update({ style: next.join(',') || undefined }),
    },
    {
      kind: 'chips',
      key: 'creator-platform',
      label: '所属平台',
      allLabel: '全部',
      options: platformOptions.map(p => ({ value: p.value, label: p.label, icon: <PlatformIcon name={p.label} /> })),
      selected: search.platform?.split(',').filter(Boolean) ?? [],
      onChange: next => update({ platform: next.join(',') || undefined }),
    },
    {
      kind: 'controls',
      key: 'creator-conditions',
      label: '筛选条件',
      checkboxes: [
        { key: 'holdingOnly', label: '仅看有持仓', checked: holdingOnly === true, onChange: checked => update({ holdingOnly: checked ? true : undefined }) },
        { key: 'ownPositions', label: '仅看本公司持仓', checked: Boolean(search.ownPositions), onChange: checked => update({ ownPositions: checked ? true : undefined }) },
        { key: 'ownBuys', label: '近30天买入本公司', checked: Boolean(search.ownBuys), onChange: checked => update({ ownBuys: checked ? true : undefined }) },
      ],
      controls: [
        {
          key: 'candidateAttr',
          node: (
            <FilterMenu
              variant="input"
              label="账号属性"
              value={search.candidateAttr ?? ''}
              width={118}
              compactValue
              options={[{ value: '', label: '全部属性' }, ...CREATOR_ATTRIBUTES]}
              onChange={v => update({ candidateAttr: v || undefined })}
            />
          ),
        },
        {
          key: 'candidateFund',
          node: (
            <FilterMenu
              variant="input"
              label="关联本公司基金"
              value={fundCode}
              width={168}
              compactValue
              options={[{ value: '', label: '关联基金不限' }, ...fundOptions]}
              onChange={v => update({ candidateFund: v || undefined, candidateSignal: undefined })}
            />
          ),
        },
        ...(fundCode
          ? [{
              key: 'candidateSignal',
              node: (
                <FilterMenu
                  variant="input"
                  label="合作动向"
                  value={search.candidateSignal ?? ''}
                  width={120}
                  compactValue
                  options={RELATION_OPTIONS}
                  onChange={v => update({ candidateSignal: v || undefined })}
                />
              ),
            }]
          : []),
      ],
    },
    {
      kind: 'controls',
      key: 'creator-metrics',
      label: '账号数据',
      controls: [
        {
          key: 'fansBand',
          node: (
            <FilterMenu
              variant="input"
              label="粉丝数"
              value={search.fansBand ?? ''}
              width={126}
              compactValue
              options={[{ value: '', label: '粉丝不限' }, ...FANS_OPTIONS]}
              onChange={v => update({ fansBand: v || undefined })}
            />
          ),
        },
        {
          key: 'rating',
          node: (
            <FilterMenu
              variant="input"
              label="达人评级"
              value={search.rating ?? ''}
              width={118}
              compactValue
              options={[{ value: '', label: '评级不限' }, ...RATING_OPTIONS]}
              onChange={v => update({ rating: v || undefined })}
            />
          ),
        },
        {
          key: 'risk',
          node: (
            <FilterMenu
              variant="input"
              label="风险标注"
              value={search.risk ?? ''}
              width={124}
              compactValue
              options={[{ value: '', label: '风险不限' }, ...RISK_OPTIONS]}
              onChange={v => update({ risk: v || undefined })}
            />
          ),
        },
      ],
      trailing: (
        <>
          <KeywordInput
            label="搜索达人"
            isLabelHidden
            size="sm"
            width={148}
            value={keyword}
            placeholder="达人名称"
            hasClear
            onSearch={value => update({ q: value || undefined })}
          />
          <KeywordInput
            label="按持仓基金筛选"
            isLabelHidden
            size="sm"
            width={168}
            value={holdingFund}
            placeholder="持仓基金代码/名称"
            hasClear
            onSearch={value => update({ holdingFund: value || undefined })}
          />
          <Button label="常用筛选" variant="ghost" size="sm" onClick={() => setViewsOpen(true)} />
          {activeFilters.length > 0 && <Button label="重置" variant="ghost" size="sm" onClick={() => update(CLEAR_FILTERS)} />}
        </>
      ),
    },
  ]

  return (
    <PageContent nav="/creators">
      <section data-creator-plaza aria-label="达人库" className="mx-auto flex w-full min-w-0 flex-col gap-5 pb-10 text-foreground">
        <PageHeading
          title="达人库"
          meta={resultsReady ? `共 ${entries.length} 位` : undefined}
          actions={
            <Segmented
              label="内容统计周期"
              value={span}
              options={[...PERIODS]}
              onChange={value => update({ contentDays: value })}
            />
          }
        />

        <CreatorInsightStrip
          stats={stats}
          rows={scopedEntries}
          content={contentIndex}
          contentReady={contentReady}
          directoryReady={indexReady}
          leads={indexReady ? scopedEntries.filter(row => row.hasOwnBuy).length : undefined}
          contentSignal={search.contentSignal}
          onRetry={content.isError ? () => void content.refetch() : undefined}
          onSelectContent={next => {
            update({ contentSignal: search.contentSignal === next ? undefined : next })
            showDirectory()
          }}
          onSelectFans={() => {
            update({ contentSignal: undefined, fansBand: '50w100w,gte100w', sort: 'fans:desc' })
            showDirectory()
          }}
          onSelectLeads={() => {
            update({ contentSignal: undefined, ownBuys: true })
            showDirectory()
          }}
        />

        {resultsReady && entries.length > 0 && (
          <>
            <FeaturedCreators
              rows={featured}
              content={contentIndex}
              ready={contentReady && (featured.length > 0 || (pageDetails.isSuccess && featuredDetails.isSuccess))}
            />
            <CreatorPlatformBoards
              rows={entries}
              platforms={(query.data?.filterOptions.platforms ?? []).filter(p => !search.platform || search.platform.split(',').includes(p.id))}
              content={contentIndex}
              ready={contentReady}
              span={span}
              onRetry={content.isError ? () => void content.refetch() : undefined}
            />
          </>
        )}

        <CatalogFilterMatrix
          ariaLabel="达人条件筛选"
          rows={matrixRows}
          footer={
            activeFilters.length > 0 || products.isError ? (
              <div className="flex flex-wrap items-center gap-2">
                {activeFilters.length > 0 && (
                  <>
                    <Filter size={13} aria-hidden className="text-ink-tertiary" />
                    {activeFilters.map(({ key, label }) => (
                      <Token
                        key={key}
                        label={label}
                        size="sm"
                        variant="muted"
                        onRemove={() => update(key === 'candidateFund' ? { candidateFund: undefined, candidateSignal: undefined } : { [key]: undefined })}
                      />
                    ))}
                  </>
                )}
                {products.isError && (
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-ink-secondary">关联基金选项加载失败</span>
                    <Button label="重试" variant="ghost" size="sm" onClick={() => void products.refetch()} />
                  </div>
                )}
              </div>
            ) : undefined
          }
        />
        <CreatorEvaluationFilters options={assessmentMenus} filters={search} onChange={update} />

        <Dialog aria-label="常用筛选" width={overlaySize.dialog.compact} isOpen={viewsOpen} onOpenChange={setViewsOpen} padding={0}>
          <DialogHeader className="px-5! py-4!" title="常用筛选" hasDivider onOpenChange={setViewsOpen} />
          <div className="flex flex-col gap-3 p-4">
            <Button label="保存当前筛选" variant="secondary" size="sm" isDisabled={!activeFilters.length} onClick={saveView} />
            {views.length === 0 && <DataPlaceholder size="compact" title="暂无保存的筛选" />}
            <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {views.map(view => (
                <div key={view.id} className="flex items-center justify-between gap-2">
                  <Button
                    label={view.name}
                    variant="ghost"
                    size="sm"
                    className="min-w-0 truncate"
                    onClick={() => {
                      update({ ...CLEAR_FILTERS, ...view.filters })
                      setViewsOpen(false)
                    }}
                  />
                  <Button
                    label="移除"
                    aria-label={'移除常用筛选 ' + view.name}
                    variant="ghost"
                    size="sm"
                    onClick={() => updateViews(views.filter(item => item.id !== view.id))}
                  />
                </div>
              ))}
            </div>
          </div>
        </Dialog>

        <section ref={resultsRef} tabIndex={-1} aria-label="达人结果" className="min-w-0 scroll-mt-4 focus-visible:outline-2 focus-visible:outline-ring">
          {!resultsReady ? (
            failed ? (
              <PanelFeedback title={evaluation.isError && assessmentFiltered ? '达人评估加载失败' : '达人加载失败'}
                onRetry={() => void (query.isError ? query.refetch() : evaluation.isError ? evaluation.refetch() : candidates.refetch())} />
            ) : signal && content.isError ? (
              <PanelFeedback title="达人内容指标加载失败" onRetry={() => void content.refetch()} />
            ) : (
              <PlazaCardsSkeleton />
            )
          ) : entries.length === 0 ? (
            <DataPlaceholder title="没有符合条件的达人" />
          ) : null}

          {resultsReady && evaluation.isError && <PanelFeedback title="达人评估加载失败" onRetry={() => void evaluation.refetch()} />}
          {resultsReady && entries.length > 0 && (
            <div className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
              <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="panel-title-art">达人列表</h2>
                  <span className="tabular text-xs text-ink-tertiary">共 {entries.length} 位</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <CreatorSort value={displayedSort ? displayedSort.key + ':' + displayedSort.dir : ''} candidate={Boolean(fundCode)} onChange={sort => update({ sort: sort || undefined })} />
                  {layout === 'table' && <ColumnSettingsControl settings={colSettings.settings} />}
                  <ViewTabs value={layout} label="达人列表视图" panelId="creator-directory-view"
                    items={[{ value: 'table', label: '列表表格' }, { value: 'cards', label: '宽卡视图' }]} onSelect={setLayout} />
                </div>
              </header>
              <ViewTabPanel id="creator-directory-view" value={layout} className="min-w-0">
              {layout === 'cards' ? (
                pageFeedback ?? <CreatorCards rows={rows} content={contentIndex} postState={content.status} />
              ) : (
                <WindowedTable
                  aria-label="达人列表"
                  data={rows as unknown as AstryxRow[]}
                  columns={visibleColumns}
                  columnLayout={colSettings.tableLayout}
                  emptyState={pageFeedback}
                  idKey="id"
                  density="balanced"
                  verticalAlign="top"
                  rowHeight={72}
                  dividers="rows"
                  hasHover
                  textOverflow="truncate"
                  className="sticky-first text-sm"
                  plugins={{ sort: sortPlugin, row: rowPlugin }}
                />
              )}
              </ViewTabPanel>
              {totalPages > 1 && (
                <div className="mt-3 flex justify-end">
                  <Pagination
                    variant="compact"
                    size="sm"
                    label="达人列表分页"
                    page={page}
                    totalPages={totalPages}
                    onChange={next => setPageSelection({ key: pageKey, page: next })}
                  />
                </div>
              )}
            </div>
          )}
        </section>
        <CompareDock inline />
      </section>
    </PageContent>
  )
}
