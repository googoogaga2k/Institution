import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Download,
  FileText,
  GitCompareArrows,
  Network,
  NotebookPen,
  SlidersHorizontal,
  Ellipsis,
  ListFilter,
  LibraryBig,
} from 'lucide-react'
import { PageContent } from '@/components/layout/app-shell'
import { type Breadcrumb } from '@/components/layout/breadcrumbs'
import { CollectedDataPanel, useCollectedRun } from '@/components/collected-data-panel'
import { FundHolderList } from './fund-holders'
import { FundDiscussions } from '@/components/fund-discussions'
import { AddToCompare } from '@/components/compare-dock'
import { FundCreatorSummary } from './fund-nav-activity'
import { FavoriteButton } from '@/components/favorite-button'
import { PlatformIcon } from '@/components/platform-icon'
import { PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { ViewTabs } from '@/components/view-tabs'
import { channelQueries } from '@/lib/channel-api'
import { contentApi } from '@/lib/content-api'
import { creatorApi, creatorKeys } from '@/lib/creator-api'
import { ProductCommissions } from '@/components/product-commissions'
import { exportCsv } from '@/lib/export-csv'
import { channelRows, operationName, type FundTask } from '@/lib/fund-operations'
import { fundResearchQuery } from '@/lib/fund-research'
import { num } from '@/lib/format'
import { productQueries, type ProductDetail } from '@/lib/product-api'
import {
  productPlatformName,
  sentimentApi,
  sentimentKeys,
  type ProductEvidence,
  type ProductFilters,
} from '@/lib/sentiment-api'
import { session } from '@/lib/session'
import { FundTaskDialog, choiceClass, fundTaskTypes, solidButton } from './fund-task-dialog'
import {
  FundPanelHeading,
  lightLink,
  panelClass,
} from './fund-investment-panels'

import { FundMasthead, NavHistory, PerformancePanel } from './fund-overview'
import { BehaviorPanels, ChannelSources, OtherDisclosures, PortfolioPanels, ProfilePanels } from './fund-fact-panels'
import { ReturnTables, RiskPanels } from './fund-research-panels'
import { FundInformationDialog, FundNoticeReader } from './fund-information-dialog'
import { fundManagers, ManagerDetails } from './fund-manager'
import { FundChannelEvidence } from './fund-channel-evidence'

const fundViews = [
  { value: 'overview', label: '业绩表现' }, { value: 'risk', label: '回撤与评价' },
  { value: 'portfolio', label: '规模与持仓' },
  { value: 'profile', label: '档案与交易' },
  { value: 'creators', label: '达人与讨论' },
] as const
type FundView = typeof fundViews[number]['value']
const destinations: Record<string, FundView> = {
  'fund-creators': 'creators', 'fund-holders': 'creators', 'fund-discussions': 'creators',
  'fund-performance': 'creators', 'fund-shelves': 'overview', 'channel-metrics': 'overview', platform: 'overview',
  'collected-data': 'overview', 'channel-evidence': 'overview', disclosures: 'overview', disclosure: 'overview',
}

const informationTitles = { notices: '基金公告', manager: '基金经理详情', records: '其他披露资料', channels: '渠道记录' } as const
type InformationView = keyof typeof informationTitles
function informationFromHash(hash: string): InformationView | null {
  if (hash === 'disclosure' || hash === 'disclosures') return 'notices'
  if (hash === 'collected-data') return 'records'
  return hash === 'fund-shelves' || hash === 'channel-evidence' ? 'channels' : null
}

export function FundWorkbench({
  detail,
  parents,
}: {
  detail: ProductDetail
  parents: Breadcrumb[]
}) {
  const { dossier, isUs } = detail
  const fund = dossier.code,
    name = dossier.name || fund
  const hash = useLocation({ select: location => location.hash })
  const navigate = useNavigate()
  const reducedMotion = useReducedMotion()
  const view = destinations[hash] ?? fundViews.find(v => v.value === hash)?.value ?? 'overview'
  const navBar = useRef<HTMLElement>(null)
  const [information, setInformation] = useState<InformationView | null>(() => informationFromHash(hash))
  const [archiveOpen, setArchiveOpen] = useState(hash === 'collected-data')
  useEffect(() => {
    setInformation(informationFromHash(hash))
    setArchiveOpen(hash === 'collected-data')
    if (hash === 'platform' || hash === 'channel-metrics') document.getElementById('fund-masthead')?.scrollIntoView({ block: 'start' })
  }, [fund, hash])
  const closeInformation = () => {
    setInformation(null)
    if (informationFromHash(hash)) void navigate({ to: '/fund/$code', params: { code: fund }, hash: 'overview', replace: true, resetScroll: false, hashScrollIntoView: false })
  }
  function openFromMenu(next: InformationView, item: HTMLButtonElement) {
    const menu = item.closest('details')
    if (menu) {
      menu.open = false
      menu.querySelector('summary')?.focus()
    }
    setInformation(next)
  }
  const selectView = (next: FundView, reveal = false) => {
    const main = navBar.current?.closest('main')
    const pinned = main && navBar.current && navBar.current.getBoundingClientRect().top <= main.getBoundingClientRect().top + 1
    void navigate({ to: '/fund/$code', params: { code: fund }, hash: next, resetScroll: false, hashScrollIntoView: false }).then(() => {
      if (reveal || pinned || window.matchMedia('(width < 64rem)').matches) {
        document.getElementById('fund-detail-panel')?.scrollIntoView({ block: 'start' })
      }
    })
  }
  const research = useQuery(fundResearchQuery(fund))
  const nav = useQuery(productQueries.nav(fund))
  const collection = useCollectedRun('funds', fund)
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const charts = useQuery(productQueries.dossierCharts(fund))
  const ant = useQuery({
    queryKey: ['funds', fund, 'channel-evidence'],
    queryFn: ({ signal }) => contentApi.fundChannel(fund, signal),
  })
  const boards = useQuery(channelQueries.boards({ fund })),
    shelves = useQuery(channelQueries.shelves({ fund }))
  const creators = useQuery({
    queryKey: creatorKeys.fundHolders([fund]),
    queryFn: ({ signal }) => creatorApi.fundHolders([fund], signal),
  })
  const filters: ProductFilters = { view: 'product', fundCode: fund, span: 30, page: 1 }
  const evidencePosts = useQuery({
    queryKey: sentimentKeys.platformPosts(account?.id, filters),
    enabled: isUs,
    queryFn: ({ signal }) => sentimentApi.platformPosts(filters, signal),
  })
  const [task, setTask] = useState<FundTask | null>(null)
  const [filter, setFilter] = useState(false),
    [channel, setChannel] = useState(''),
    [expanded, setExpanded] = useState(false)
  const channels = channelRows(fund, boards.data, shelves.data)
  const people = creators.data?.[fund] ?? []
  const activity = detail.creatorActivity
  const trades = activity?.rows ?? []
  const directPosts = (isUs ? (evidencePosts.data?.items ?? []) : (ant.data?.relatedPosts ?? [])).filter(
    (p) => p.fundCode === fund,
  )
  const refs = new Set(directPosts.map(p => p.ref))
  const urls = new Set(directPosts.flatMap((p) => (p.url ? [p.url] : [])))
  const linkedPosts: ProductEvidence[] = ant.data?.contentVisible
    ? ant.data.posts
        .filter((p) => p.fundCodes.includes(fund) && !refs.has('post:' + p.contentId + ':' + fund) && !(p.targetUrl && urls.has(p.targetUrl)))
        .map((p) => ({
          ref: 'channel:' + p.contentId,
          fundCode: fund,
          platform: p.source,
          tone: 'unrated',
          type: 'creator',
          author: p.bloggerName,
          title: p.title,
          summary: p.summary,
          url: p.targetUrl,
          publishedAt: p.publishedAt,
          observedAt: null,
          readCount: p.readCount,
          commentCount: p.commentCount,
          signalType: null,
          signalNote: null,
        }))
    : []
  const posts = [...directPosts, ...linkedPosts].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))

  const evidence = ant.data,
    profile = charts.data?.profile
  const history = charts.data?.holderHistory ?? []
  const standardTask = () => setTask({ ...fundTaskTypes[0], brief: '' })
  function exportReport() {
    const selectedChannels = channels.filter(c => !channel || c.name === channel)
    const rows: Array<Array<string | number>> = [
      ['统计范围', '基金份额', fund, name],
      ['统计范围', '达人操作', [activity?.from, activity?.through].filter(Boolean).join(' 至 '), '金额（元） / 份额（份）'],
      ['统计范围', '渠道', selectedChannels.map(c=>c.name).join('、'), evidence?.reportDate ?? '日期未披露'],
      ['基金档案', '基金名称', name],
      ['基金档案', '基金代码', fund],
      ['基金档案', '基金经理', profile?.managers ?? ''],
      ['基金档案', '成立日期', profile?.established ?? ''],
      ['基金档案', '规模（元）', dossier.sizeYuan ?? ''],
      ['渠道', '蚂蚁财富披露持有人', evidence?.holders ?? '', evidence?.reportDate ?? ''],
      ...selectedChannels.map(c => ['平台推荐位与榜单', c.name, [...c.placements].join('；'), [...c.rankings].join('；')]),
      ...trades.map(r => ['达人操作', r.date, r.creatorName ?? '', operationName(r.type), r.amount ?? '', r.shares ?? '', r.targetFundName ?? '', r.pending ? '待确认' : '已确认']),
      ...(charts.data?.returns ?? []).map((r) => [
        '区间收益（%）',
        r.label || r.periodKey,
        r.pct ?? '',
        r.peerAvgPct ?? '',
      ]),
      ...(charts.data?.stockHoldings ?? []).map((h) => [
        '披露持仓',
        h.reportDate ?? '',
        h.stockName,
        h.stockCode ?? '',
        h.weightPct ?? '',
      ]),
      ...people.map((p) => ['达人持仓', p.name ?? '', p.amount ?? '', p.date]),
      ...posts.map((p) => [
        '社区原帖',
        p.publishedAt ?? '',
        productPlatformName(p.platform),
        p.title || p.summary || '',
      ]),
    ]
    exportCsv(fund + '-投研与渠道报告.csv', ['板块', '项目或日期', '已披露数据', '明细'], rows)
  }
  const filteredChannels = (expanded || channel ? channels : channels.slice(0, 4)).filter(
    (c) => !channel || c.name === channel,
  )
  const compareLink = (
    <Link className={choiceClass} to="/fund-compare" search={{ codes: fund }}>
      <GitCompareArrows size={15} />
      基金对比
    </Link>
  )
  const actions = <nav aria-label="基金档案操作" className="flex min-w-0 items-center gap-1.5 md:col-start-2 md:row-start-5 md:justify-self-end lg:col-start-3 lg:row-start-2">
    <button type="button" title="基金公告" aria-label="基金公告" aria-haspopup="dialog" onClick={() => setInformation('notices')}
      className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-popover px-2 text-sm font-medium hover:border-primary/40 hover:text-primary sm:px-3"><FileText size={16}/><b className="hidden font-medium sm:inline">公告</b></button>
    <FavoriteButton kind="fund" id={fund} name={name} sub={fund} size="md" className="h-10 min-w-10"/>
    <button className={solidButton + ' h-10'} onClick={standardTask}><NotebookPen size={15}/>
      <b className="font-medium sm:hidden">发起需求</b><b className="hidden font-medium sm:inline">发起运营需求</b></button>
    <details className="group relative">
      <summary aria-label="更多基金操作" className={choiceClass + ' size-10 cursor-pointer list-none [&::-webkit-details-marker]:hidden'}><Ellipsis size={19}/></summary>
      <nav aria-label="更多基金操作" className="absolute right-0 z-40 mt-2 grid w-max min-w-44 gap-2 rounded-xl border border-border bg-popover p-3 shadow-lg">
        {compareLink}
        <button type="button" className={choiceClass} onClick={e => openFromMenu('channels', e.currentTarget)}><Network size={14}/>渠道记录</button>
        <button type="button" className={choiceClass} onClick={e => openFromMenu('records', e.currentTarget)}><LibraryBig size={14}/>其他披露资料</button>
        <AddToCompare kind="fund" id={fund} name={name} sub={fund}/>
        <button className={choiceClass} disabled={!account?.export || [charts, boards, shelves, ant, ...(isUs ? [evidencePosts] : []), creators].some(q => q.isPending)}
          onClick={exportReport}><Download size={14}/>导出投研与渠道报告</button>
      </nav>
    </details>
  </nav>
  const navFeedback = nav.isError ? <PanelFeedback title="历史净值加载失败" onRetry={() => void nav.refetch()}/> : nav.isPending ? <Skeleton className="h-32"/> : null
  return (
    <PageContent title={name} parents={parents} nav={parents[0]?.nav ?? '/peers'}
      productCode={isUs ? fund : undefined}>
      <section aria-label="基金详情" className="mb-8 grid min-w-0 gap-3 md:gap-4">
        <FundMasthead dossier={dossier} own={isUs} charts={charts.data} research={research.data} nav={nav.data} actions={actions}
          commissions={isUs && account ? <ProductCommissions key={fund} actor={account.id} code={fund} name={name}/> : undefined}
          browse={collection.data?.monthlyBrowseText} openManager={() => setInformation('manager')}/>
        <nav ref={navBar} aria-label="基金详情导航" className="sticky top-0 z-20 flex min-w-0 items-center gap-1 border-b border-border bg-background">
          <section className="min-w-0 flex-1"><ViewTabs items={fundViews} value={view} onSelect={selectView} label="基金详情板块" panelId="fund-detail-panel" size="lg" className="border-b-0"/></section>
          <label className="relative grid size-11 shrink-0 place-items-center border-l border-border/60 text-(--ink-secondary) lg:hidden">
            <ListFilter size={17} aria-hidden/><select aria-label="选择详情板块" className="absolute inset-0 size-full cursor-pointer opacity-0 focus-visible:opacity-100" value={view}
              onChange={e => selectView(e.target.value as FundView)}>{fundViews.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}</select>
          </label>
        </nav>
        {research.isError && <PanelFeedback title="基金采集资料加载失败" onRetry={() => void research.refetch()}/>}
        {charts.isError && <PanelFeedback title="基金投研资料加载失败" onRetry={() => void charts.refetch()}/>}
        <motion.section id="fund-detail-panel" key={view} role="tabpanel" aria-labelledby={'fund-detail-panel-' + view} tabIndex={0}
          initial={reducedMotion ? false : { opacity: 0.88, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.17 }}
          className="grid min-w-0 scroll-mt-14 gap-4">
          {view === 'overview' && <>
            <section className="grid min-w-0 items-start gap-5 border-t border-border/50 bg-popover px-3 py-4 sm:px-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:gap-7 xl:px-6 xl:py-5">
              {research.isPending ? <Skeleton className="h-80"/> : research.data && <PerformancePanel research={research.data} charts={charts.data} openProfile={() => selectView('profile', true)}/>}
              {research.isPending ? <Skeleton className="h-36"/> : <ReturnTables research={research.data} charts={charts.data} nav={navFeedback ?? <NavHistory nav={nav.data}/>}/>}
            </section>
            {charts.isPending ? <Skeleton className="h-64"/> : <BehaviorPanels charts={charts.data} nav={nav.data}/>}
          </>}
          {view === 'risk' && (research.isPending ? <Skeleton className="h-64"/> : research.data && <RiskPanels research={research.data}/>)}
          {view === 'portfolio' && (charts.isPending || research.isPending ? <Skeleton className="h-64"/> : <PortfolioPanels charts={charts.data} research={research.data}/>)}
          {view === 'profile' && (research.isPending ? <Skeleton className="h-64"/> : <ProfilePanels dossier={dossier} charts={charts.data} research={research.data}/>)}
          {view === 'creators' && <section id="fund-creators" className="grid min-w-0 gap-4">
            <FundCreatorSummary code={fund} holders={people} ready={creators.isSuccess}/>
            <section className="grid min-w-0 gap-4 [--fund-feed-height:clamp(27rem,54dvh,37rem)] xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <article id="fund-holders" className={panelClass + ' flex h-[var(--fund-feed-height)] min-h-0 flex-col scroll-mt-20'}>
                {creators.isPending || creators.isError ? <><h2 className="panel-title-art">持仓达人</h2>
                  {creators.isError ? <PanelFeedback title="持仓达人读取失败" onRetry={() => void creators.refetch()}/> : <Skeleton className="h-24"/>}</>
                  : <FundHolderList key={fund} rows={people} code={fund} activity={activity} bounded/>}
              </article>
              <FundDiscussions key={fund} code={fund}/>
            </section>
          </section>}
        </motion.section>
      </section>
      {information && <FundInformationDialog key={information} title={informationTitles[information]} context={name + ' · ' + fund} close={closeInformation}>
        {information === 'notices' && (charts.isError ? <PanelFeedback title="基金公告加载失败" onRetry={() => void charts.refetch()}/> :
          charts.isPending ? <Skeleton className="h-48"/> : <FundNoticeReader notices={charts.data?.notices ?? []}/>)}
        {information === 'manager' && <>
          {research.isError && <PanelFeedback title="基金经理资料加载失败" onRetry={() => void research.refetch()}/>}
          {research.isPending ? <Skeleton className="h-24"/> : <ManagerDetails managers={fundManagers(research.data, charts.data?.profile)}/>}
        </>}
        {information === 'records' && <>
          {research.isError || charts.isError ? <PanelFeedback title="披露资料加载失败" onRetry={() => void Promise.all([research.refetch(), charts.refetch()])}/> : research.isPending || charts.isPending ? <Skeleton className="h-24"/> : <OtherDisclosures research={research.data} charts={charts.data}/>}
          <details className="mt-4 border-t border-border pt-3" open={archiveOpen} onToggle={e => setArchiveOpen(e.currentTarget.open)}>
            <summary className="cursor-pointer py-2 text-sm font-semibold">查看原始采集字段</summary>
            {archiveOpen && <CollectedDataPanel resource="funds" subject={fund}/>}
          </details>
        </>}
        {information === 'channels' && <>
          <ChannelSources research={research.data} charts={charts.data}/>
          <div className="mb-4"><FundChannelEvidence code={fund}/></div>
          {history.length > 1 && <details className="mb-4 border-b border-border pb-3 text-sm"><summary className="cursor-pointer py-2 font-medium">历次持有人披露</summary>
            <ul className="mt-2 max-h-36 space-y-1 overflow-auto">{history.map(p=><li key={p.date}>{p.date} · {num(p.count,0)} 人持有</li>)}</ul></details>}
          <article id="fund-shelves" className="min-w-0">
              <FundPanelHeading
                icon={<Network size={19} />}
                title="平台推荐位与榜单"
                action={channels.length > 1 &&
                  <button
                    className={choiceClass}
                    aria-expanded={filter}
                    onClick={() => {
                      setFilter(!filter)
                      if (filter) setChannel('')
                    }}
                  >
                    <SlidersHorizontal size={13} />
                    筛选平台
                  </button>
                }
              />
              {filter && (
                <label className="mb-3 flex items-center gap-2 text-xs">
                  渠道平台
                  <select className={choiceClass} value={channel} onChange={(e) => setChannel(e.target.value)}>
                    <option value="">全部渠道</option>
                    {channels.map((c) => (
                      <option key={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
              )}
              {(boards.isError || shelves.isError) && (
                <PanelFeedback
                  title="部分渠道数据加载失败"
                  onRetry={() => void Promise.all([boards.refetch(), shelves.refetch()])}
                />
              )}
              {channels.length > 0 ? <section className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-muted-foreground">
                    <tr>
                      {['平台', '推荐位置', '榜单排名', '操作'].map(
                        (t) => (
                          <th className="px-2 py-3 font-medium" key={t}>
                            {t}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredChannels.map((c) => (
                      <tr key={c.name} className="border-t border-border/65">
                        <th scope="row" className="px-2 py-4">
                          <b className="flex items-center gap-2 whitespace-nowrap">
                            <PlatformIcon name={c.name} />
                            {c.name}
                          </b>
                        </th>
                        {[c.placements, c.rankings].map((items, i) => <td key={i} className="px-2 py-3">
                          {items.size ? <ul className="space-y-1">{[...items].map(item => <li key={item}>{item}</li>)}</ul> :
                            <span className="text-muted-foreground">{(i ? boards : shelves).isError ? '读取失败' : (i ? boards : shelves).isPending ? '读取中' : '暂无记录'}</span>}
                        </td>)}
                        <td className="px-2 py-3">
                          <button
                            className={lightLink}
                            onClick={() => {
                              closeInformation()
                              setTask({
                                title: c.name + '渠道运营需求',
                                category: '其他定制',
                                deliverable: '渠道运营方案',
                                platforms: [c.platform],
                                brief: [fund, c.name + '渠道运营', ...c.placements, ...c.rankings, new URL('/channels?fund='+fund+(boards.data?.statDate ? '&date='+boards.data.statDate : ''),window.location.origin).href].join('；'),
                              })
                            }}
                          >
                            发起渠道需求
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section> : boards.isPending || shelves.isPending ? <Skeleton className="h-24"/> :
                !boards.isError && !shelves.isError && <p className="text-sm text-muted-foreground">暂无本基金的平台推荐位或榜单记录</p>}
              <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                {channels.length > 0 && <small className="text-muted-foreground">{channels.length} 个平台有记录</small>}
                {channels.length > 4 && (
                  <button className={lightLink} onClick={() => setExpanded(!expanded)}>
                    {expanded ? '收起渠道' : '展开其余渠道'}
                  </button>
                )}
                <Link className={lightLink} to="/channels" search={{ view: 'dynamics', fund }}>查看本基金渠道动态 <ArrowRight size={13} /></Link>
                <Link className={lightLink} to="/channels" search={{ fund }}>
                  查看渠道榜单 <ArrowRight size={13} />
                </Link>
              </footer>
            </article>
        </>}
      </FundInformationDialog>}
      {task && <FundTaskDialog dossier={dossier} isOwn={isUs} seed={task} close={() => setTask(null)} />}
    </PageContent>
  )
}
