import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation, useParams, useSearch, useNavigate } from '@tanstack/react-router'
import { PageContent } from '@/components/layout/app-shell'
import { marketFundList, type Breadcrumb } from '@/components/layout/breadcrumbs'
import { PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ViewTabPanel, ViewTabs } from '@/components/view-tabs'
import { ApiError } from '@/lib/api'
import { creatorApi, creatorKeys, type Operation } from '@/lib/creator-api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { queryClient } from '@/lib/query-client'
import { session } from '@/lib/session'
import { CreatorHomeOverview, CreatorHoldings } from './creator-home-overview'
import { CreatorAbility, CreatorTradeCalendar } from './creator-home-analysis'
import { CreatorOperationLedger } from './creator-operation-ledger'
import { CreatorOpinions } from './creator-opinions'
import { filterOperationRows, operationsByDate, operationWindowRows, type OperationFilter } from './creator-operation-model'
import { CreatorFundFocus, isOperationInFund } from './creator-fund-focus'
import { useCreatorEvaluations } from '@/lib/creator-evaluation'
import { CREATOR_RISK_SECTION, CreatorEvaluationPanel } from './creator-evaluation'
import './creator-detail.css'

type Search = {
  product?: string; span?: number; share?: string; kind?: 'ops' | 'posts' | 'hold' | 'sentiment'
  group?: 'buy' | 'sell' | 'hold'; tab?: 'activity'
}
const archiveSections = [
  { value: 'creator-observations', label: '基金操作概览' },
  { value: 'creator-holdings', label: '持仓配置' },
  { value: 'creator-evaluation', label: '综合评估' },
  { value: 'creator-posts', label: '观点' },
] as const
type ArchiveSection = (typeof archiveSections)[number]['value']
const LEDGER_ANCHOR = 'creator-activity'

function parents(search: Search): Breadcrumb[] {
  if (!search.product) return [{ label: '达人库', href: '/creators', nav: '/creators' }, { label: '探索达人', href: '/creators' }]
  const href = '/fund/' + search.product
  const trail = [...marketFundList, { label: search.product, href }]
  return search.group ? [...trail, { label: { buy: '买入达人', sell: '卖出达人', hold: '持仓达人' }[search.group], href: href + '/creators/' + search.group }] : trail
}

export function CreatorDetail() {
  const { creatorId } = useParams({ from: '/_authenticated/creators/$creatorId' })
  const search = useSearch({ from: '/_authenticated/creators/$creatorId' })
  return <CreatorView key={creatorId} id={creatorId} search={search} />
}

function CreatorView({ id, search }: { id: string; search: Search }) {
  const navigate = useNavigate({ from: '/creators/$creatorId' })
  const hash = useLocation({ select: location => location.hash })
  const defaultView: ArchiveSection = !hash && !search.tab
    ? search.kind === 'hold' && !search.product ? 'creator-holdings'
      : search.kind === 'posts' || search.kind === 'sentiment' ? 'creator-posts' : 'creator-observations'
    : 'creator-observations'
  const openRisk = hash === CREATOR_RISK_SECTION
  const view = openRisk ? 'creator-evaluation' : archiveSections.find(section => section.value === hash)?.value ?? defaultView
  const openLedger = hash === LEDGER_ANCHOR || search.tab === 'activity' || (!hash && search.kind === 'ops')

  const [onlyCompany, setOnlyCompany] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [hideAutoInvest, setHideAutoInvest] = useState(false)
  const [actionType, setActionType] = useState<OperationFilter>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null)
  const [showAllForCode, setShowAllForCode] = useState<string>()

  const companyCodes = new Set(session.get()?.account.productCodes ?? [])
  const isCompanyFund = (code: string | null) => code != null && companyCodes.has(code)
  const includesFund = (code: string | null) => !onlyCompany || isCompanyFund(code)
  const includesOperation = (row: Operation) => includesFund(row.fundCode) || includesFund(row.targetFundCode)
  const focusCode = [search.share, search.product].find(code => code && /^\d{6}$/.test(code) && includesFund(code))
  const onlyFund = !!focusCode && showAllForCode !== focusCode
  const nav = useRef<HTMLElement>(null)
  const span = [7, 30, 90].includes(search.span || 0) ? search.span! : 30
  const filter = { span }
  const detail = useQuery({ queryKey: creatorKeys.detail(id), queryFn: ({ signal }) => creatorApi.profile(id, signal) })
  const denied = detail.error instanceof ApiError && detail.error.status === 403
  const missing = detail.error instanceof ApiError && detail.error.status === 404
  const source = denied || missing ? undefined : detail.data
  const evaluation = useCreatorEvaluations([id], Boolean(source), onlyCompany)
  const assessment = evaluation.data?.rows[id]
  const assessmentCatalog = evaluation.data?.catalog
  const profile = source && onlyCompany ? {
    ...source,
    holdings: source.holdings.filter(row => includesFund(row.fundCode)),
    footprints: source.footprints.filter(includesOperation),
  } : source
  const activities = view === 'creator-observations' && !!profile
  const feed = useQuery({ enabled: activities, queryKey: creatorKeys.feed(id, filter), queryFn: ({ signal }) => creatorApi.feed(id, filter, signal) })
  const postFilter = { span: 90, type: 'posts' }
  const olderPosts = useQuery({
    enabled: span !== 90 && activities,
    queryKey: creatorKeys.feed(id, postFilter),
    queryFn: ({ signal }) => creatorApi.feed(id, postFilter, signal),
  })
  const posts = (span !== 90 ? olderPosts.data?.posts : undefined) ?? feed.data?.posts ?? []
  const name = profile ? creatorDisplayName(profile.name, id) : '达人详情'
  const scopedRows = operationWindowRows(feed.data, source?.footprints ?? []).filter(row =>
    includesOperation(row) && (!onlyFund || isOperationInFund(row, focusCode)))
  const matchingRows = filterOperationRows(scopedRows, actionType, hideAutoInvest, query)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const dateRows = operationsByDate(matchingRows)
  const from = feed.data?.from ?? null
  const through = feed.data?.through ?? null
  const activeDate = selectedDate && from && through && selectedDate >= from && selectedDate <= through ? selectedDate : null
  const visibleRows = activeDate ? dateRows.get(activeDate) ?? [] : matchingRows
  const ledgerReady = activities && !feed.isPending

  useEffect(() => {
    if (!openLedger || !ledgerReady) return
    // 原流水页签的锚点现在指向概览内的流水区域。
    if (hash !== LEDGER_ANCHOR || search.tab) {
      void navigate({ search: old => ({ ...old, tab: undefined }), hash: LEDGER_ANCHOR,
        replace: true, resetScroll: false, hashScrollIntoView: false })
      return
    }
    document.getElementById(LEDGER_ANCHOR)?.scrollIntoView({ block: 'start' })
  }, [openLedger, ledgerReady, hash, search.tab, navigate])

  useEffect(() => {
    setSelectedDate(null)
    setShowAllForCode(undefined)
    setPage(1)
    setHighlightedDate(null)
  }, [search.share, search.product])

  function focusRisk() {
    const risk = document.getElementById(CREATOR_RISK_SECTION)
    risk?.focus({ preventScroll: true })
    risk?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  useEffect(() => {
    if (!openRisk || !source || evaluation.isPending || evaluation.isError) return
    const frame = requestAnimationFrame(focusRisk)
    return () => cancelAnimationFrame(frame)
  }, [openRisk, source, evaluation.isPending, evaluation.isError])

  function openRiskSection() {
    if (openRisk) {
      focusRisk()
    } else {
      void navigate({ search: old => ({ ...old, tab: undefined }), hash: CREATOR_RISK_SECTION,
        resetScroll: false, hashScrollIntoView: false })
    }
  }

  function selectSection(next: ArchiveSection) {
    const bar = nav.current
    const main = bar?.closest('main')
    const pinned = bar && main && bar.getBoundingClientRect().top <= main.getBoundingClientRect().top + 1
    void navigate({ search: old => ({ ...old, tab: undefined }), hash: next, resetScroll: false, hashScrollIntoView: false }).then(() => {
      if (pinned) document.getElementById('creator-detail-panel')?.scrollIntoView({ block: 'start' })
    })
  }

  function setDate(next: string | null) {
    setSelectedDate(next)
    setPage(1)
    setHighlightedDate(null)
  }

  function selectDate(date: string) {
    const next = date === activeDate ? null : date
    setDate(next)
    if (!next) return
    const ledger = document.getElementById(LEDGER_ANCHOR)
    const header = ledger?.querySelector('header')
    const viewportBottom = ledger?.closest('main')?.getBoundingClientRect().bottom ?? window.innerHeight
    if (header && header.getBoundingClientRect().bottom > viewportBottom) {
      ledger?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    }
  }

  function showFundLedger() {
    setShowAllForCode(undefined)
    setDate(null)
    if (hash === LEDGER_ANCHOR) {
      document.getElementById(LEDGER_ANCHOR)?.scrollIntoView({ block: 'start' })
    } else {
      void navigate({ search: old => old, hash: LEDGER_ANCHOR, resetScroll: false, hashScrollIntoView: false })
    }
  }

  function refresh() {
    void detail.refetch()
    void evaluation.refetch()
    void queryClient.invalidateQueries({ queryKey: creatorKeys.feed(id, filter) })
    void queryClient.invalidateQueries({ queryKey: creatorKeys.holdingHistory(id) })
  }

  return (
    <section className="creator-page">
      <PageContent nav="/creators" title={name} parents={parents(search)}>
        {!profile ? (
          denied ? null : detail.isError ? (
            <PanelFeedback title={missing ? '未找到该达人' : '达人档案加载失败'}
              onRetry={() => void detail.refetch()} action={{ to: '/creators', label: '返回达人库' }} />
          ) : <Skeleton className="h-64 w-full rounded-2xl" />
        ) : (
          <section aria-label="达人主页" className="cp-body">
            <CreatorHomeOverview profile={profile} onlyCompany={onlyCompany}
              onCompanyChange={next => { setOnlyCompany(next); setPage(1); setHighlightedDate(null) }}
              isCompanyFund={isCompanyFund} hasObservedOperations={Boolean(source?.footprintThrough && source.footprints.length)}
              evaluation={assessment} onOpenRisk={openRiskSection} />
            {focusCode && <CreatorFundFocus code={focusCode} profile={profile} recent={profile.footprints} onOpenOperations={showFundLedger} />}
            <nav ref={nav} className="cp-nav" aria-label="档案导航">
              <ViewTabs items={archiveSections} value={view} onSelect={selectSection} size="lg"
                label="达人档案板块" panelId="creator-detail-panel" className="border-b-0" />
            </nav>
            <ViewTabPanel id="creator-detail-panel" value={view} className="cp-tab-panel">
              {view === 'creator-observations' ? (
                <section className="cp-operation-overview" id="creator-observations" aria-label="基金操作概览">
                  <div className="cp-observation">
                    <CreatorTradeCalendar from={from} through={through} dateRows={dateRows} holdings={profile.holdings}
                      selectedDate={activeDate} highlightedDate={highlightedDate} onSelect={selectDate}
                      hideAutoInvest={hideAutoInvest} onHideAutoInvest={next => {
                        setHideAutoInvest(next)
                        if (next && actionType === 'auto_invest') setActionType('all')
                        setPage(1)
                        setHighlightedDate(null)
                      }}
                      isCompanyFund={isCompanyFund} loading={feed.isPending} failed={feed.isError}
                      retry={() => void feed.refetch()} />
                    <CreatorAbility profile={profile} onlyCompany={onlyCompany} />
                  </div>
                  <CreatorOperationLedger rows={visibleRows} name={name} profile={profile} feed={feed.data}
                    posts={onlyCompany ? posts.filter(post => post.fundCodes.some(isCompanyFund)) : posts}
                    span={span} onSpan={next => {
                      setDate(null)
                      void navigate({ search: old => ({ ...old, span: next }), hash, replace: true,
                        resetScroll: false, hashScrollIntoView: false })
                    }}
                    isCompanyFund={isCompanyFund} focusCode={focusCode} onlyCompany={onlyCompany} onlyFund={onlyFund}
                    onOnlyFund={() => { setShowAllForCode(onlyFund ? focusCode : undefined); setPage(1); setHighlightedDate(null) }}
                    selectedDate={activeDate} onClearDate={() => setDate(null)} hideAutoInvest={hideAutoInvest}
                    actionType={actionType} onActionType={next => { setActionType(next); setPage(1); setHighlightedDate(null) }}
                    query={query} onQuery={next => { setQuery(next); setPage(1); setHighlightedDate(null) }}
                    page={page} onPage={next => { setPage(next); setHighlightedDate(null) }} onHighlight={setHighlightedDate}
                    clearFilters={() => { setActionType('all'); setQuery(''); setHideAutoInvest(false); setShowAllForCode(focusCode); setDate(null) }}
                    openAnalysis={!!search.share} loading={feed.isPending} failed={feed.isError} retry={() => void feed.refetch()} />
                </section>
              ) : view === 'creator-evaluation' ? (
                evaluation.isError ? <PanelFeedback title="综合评估加载失败" onRetry={() => void evaluation.refetch()} />
                  : evaluation.isPending ? <Skeleton className="h-80 w-full rounded-xl" />
                    : <CreatorEvaluationPanel evaluation={assessment} catalog={assessmentCatalog}
                      benchmark={evaluation.data?.benchmark} highlightRisk={openRisk} />
              ) : view === 'creator-posts' ? (
                <CreatorOpinions id={id} span={search.kind === 'posts' && search.span ? span : 90}
                  onlyCompany={onlyCompany} isCompanyFund={isCompanyFund} />
              ) : <CreatorHoldings profile={profile} isCompanyFund={isCompanyFund}
                onlyCompany={onlyCompany} refresh={refresh} refreshing={detail.isFetching} />}
            </ViewTabPanel>
          </section>
        )}
      </PageContent>
    </section>
  )
}
