import { overlaySize } from '@/components/layout/overlay-size'
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChartNoAxesCombined, ChevronRight, ListOrdered, UsersRound } from 'lucide-react'
import { Dialog, DialogHeader } from '@/components/ui/dialog'
import { Pagination } from '@/components/ui/pagination'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { AuthorizedProducts } from '@/components/authorized-products'
import { CreatorOperationList } from '@/components/creator-operation-list'
import { OverviewWorkbench } from '@/components/overview-workbench'
import { ObservedHolderList, ObservedHoldingChart, HolderAudienceChart } from '@/components/observed-holdings'
import { SentimentPostCard } from '@/components/sentiment-post-card'
import { Skeleton } from '@/components/page-skeleton'
import { CreatorTradingChart } from '@/components/charts'
import { Segmented } from '@/components/segmented'
import { productQueries, type CreatorOperation } from '@/lib/product-api'
import { CREATOR_OPERATION_LABELS, creatorDisplayName } from '@/lib/creator-labels'
import { EMPTY, num, tradeYuan } from '@/lib/format'
import { INFLOW, OUTFLOW } from '@/lib/tone'
import { sentimentApi, sentimentKeys, type ProductEvidence } from '@/lib/sentiment-api'
import { SentimentPostDetail } from './sentiment-post-detail'

const metricArt = {
  products: '/fund-data-plaza.webp',
  holders: '/fund-metrics/holders.webp',
  activity: '/fund-metrics/net-buy.webp',
  sentiment: '/fund-metrics/discussion.webp',
} as const

function rankBadge(index: number) {
  if (index === 0) return 'bg-pending text-pending-foreground font-bold'
  if (index < 3) return 'bg-muted text-foreground/80 font-semibold'
  return 'text-ink-tertiary'
}

/** 面板头内置单行 Tab：遵循 Modern Web Guidance tabs 规范（方向键切换 + 伪元素下划线 + 右侧弱链接「更多 >」） */
function InlineTabBoard<K extends string>({
  label,
  icon,
  tabs,
  value,
  onChange,
  moreLink,
  children,
}: {
  label: string
  icon: ReactNode
  tabs: readonly { key: K; label: string }[]
  value: K
  onChange: (next: K) => void
  moreLink: ReactNode
  children: ReactNode
}) {
  const baseId = useId()
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = tabs.findIndex(item => item.key === value)
    if (idx < 0) return
    let nextIdx = -1
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') nextIdx = 0
    else if (event.key === 'End') nextIdx = tabs.length - 1
    if (nextIdx >= 0) {
      event.preventDefault()
      const next = tabs[nextIdx]
      onChange(next.key)
      document.getElementById(`${baseId}-tab-${next.key}`)?.focus()
    }
  }

  return (
    <article className="overview-panel overview-board flex min-w-0 flex-col">
      <header className="flex min-h-12 items-center gap-2 px-4 sm:px-5">
        <span aria-hidden className="shrink-0 text-primary [&>svg]:size-4">{icon}</span>
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={handleKeyDown}
          className="flex min-w-0 flex-nowrap items-center gap-4 scroll-fade-x"
        >
          {tabs.map(tab => {
            const selected = tab.key === value
            return (
              <button
                key={tab.key}
                id={`${baseId}-tab-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange(tab.key)}
                className="panel-inline-tab shrink-0"
              >
                {tab.label}
              </button>
            )
          })}
        </div>
        <div className="ml-auto shrink-0">{moreLink}</div>
      </header>
      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${value}`}
        className="flex-1 px-4 py-2"
      >
        {children}
      </div>
    </article>
  )
}

const titles = { products:'本公司基金', holders:'持仓达人', activity:'达人操作动态', sentiment:'本公司舆情动态' } as const
type Detail = keyof typeof titles

function OperationHistory({ rows }: { rows: CreatorOperation[] }) {
  const [type,setType] = useState('')
  const [status,setStatus] = useState('')
  const [date,setDate] = useState('')
  const filtered = rows.filter(op=>(!type || op.type===type) && (!status || op.pending===(status==='pending')) && (!date || date===op.date))
  return <section>
    <header className="my-3 flex flex-wrap items-center gap-2 text-sm [&_select]:rounded-md [&_select]:border [&_select]:border-border [&_select]:bg-card [&_select]:p-1.5">
      <select aria-label="操作日期" value={date} onChange={e=>setDate(e.target.value)}><option value="">全部日期</option>{[...new Set(rows.map(op=>op.date))].sort().reverse().map(d=><option key={d}>{d}</option>)}</select>
      <select aria-label="操作类型" value={type} onChange={e=>setType(e.target.value)}><option value="">全部类型</option>{Object.entries(CREATOR_OPERATION_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
      <select aria-label="确认状态" value={status} onChange={e=>setStatus(e.target.value)}><option value="">全部状态</option><option value="confirmed">已确认</option><option value="pending">确认中</option></select>
      <small className="tabular text-ink-tertiary">{filtered.length} 条</small>
    </header>
    {filtered.length ? <CreatorOperationList rows={filtered}/> : <DataPlaceholder title="当前条件下暂无操作记录"/>}
  </section>
}

export function OverviewOperations({actor, notifications}: {actor?: string; notifications: ReactNode}) {
  const [detail,setDetail] = useState<Detail|null>(null)
  const [page,setPage] = useState(1)
  const [post,setPost] = useState<ProductEvidence>()
  const [span,setSpan] = useState<7|30|90>(30)
  const [fundBoardTab, setFundBoardTab] = useState<'inflow' | 'holders'>('inflow')
  const [creatorBoardTab, setCreatorBoardTab] = useState<'holdings' | 'activity'>('holdings')
  const products = useQuery(productQueries.products({span}))
  const holders = useQuery(productQueries.holdingsSummary())
  const activity = useQuery(productQueries.creatorActivity())
  const params = {view:'company',span:7,page:detail === 'sentiment' ? page : 1} as const
  const feed = useQuery({queryKey:sentimentKeys.platformPosts(actor,params),queryFn:({signal})=>sentimentApi.platformPosts(params,signal),enabled:!!actor})
  const actions = useQuery({
    queryKey: sentimentKeys.actions(actor,false),
    queryFn: ({signal}) => sentimentApi.actions(false,signal),
    enabled: detail === 'sentiment',
  })
  const cases = actions.data?.filter(a => a.kind === 'case' && (a.status === 'open' || a.status === 'processing'))
  const rows = products.data?.rows
  const mapped = rows?.every(r=>r.productId)
  const count = rows && (mapped ? new Set(rows.map(r=>r.productId)).size : rows.length)
  const daily = products.data?.dailyFlow.filter(day=>day.trades>0)
  const close = (open:boolean) => {if (!open) {setDetail(null);setPage(1)}}

  const topInflowFunds = (rows ?? [])
    .filter(r => r.net != null && Number.isFinite(Number(r.net)))
    .toSorted((a, b) => Number(b.net) - Number(a.net))
    .slice(0, 5)
  const topHolderFunds = (rows ?? [])
    .filter(r => Number(r.holders) > 0)
    .toSorted((a, b) => Number(b.holders) - Number(a.holders))
    .slice(0, 5)
  const topCreators = (holders.data?.holders ?? [])
    .filter(h => Number(h.amount) > 0)
    .toSorted((a, b) => Number(b.amount) - Number(a.amount))
    .slice(0, 5)
  const recentOps = (activity.data?.rows ?? []).slice(0, 5)

  const entries = [
    {key:'products', title:mapped===false ? '本公司基金份额' : titles.products, value:count, unit:mapped===false ? '个份额':'只', note:rows ? '授权范围 · '+rows.length+' 个份额' : '查看授权产品'},
    {key:'holders',title:titles.holders,value:holders.data?.date ? holders.data.holderCount : undefined,unit:'人',note:holders.data?.date ? '持仓快照 · '+holders.data.date : '查看已观察持仓'},
    {key:'activity',title:titles.activity,value:activity.data?.rows.length,unit:'条', note:'本公司基金 · 近 7 天'},
    {key:'sentiment',title:titles.sentiment,value:feed.data?.total,unit:'篇',note:'本公司相关原帖 · 近 7 天'},
  ] as const

  return <>
    <section aria-label="本公司运营概览" className="overview-metrics">
      {entries.map(({key, title, value, unit, note}) => (
        <button type="button" key={key} data-metric={key} aria-haspopup="dialog" onClick={() => setDetail(key)} className="overview-metric">
          <img src={metricArt[key]} alt="" className="overview-metric-art" />
          <span className="overview-metric-label">{title}<ArrowUpRight size={13} aria-hidden /></span>
          <strong className="overview-metric-value">{value?.toLocaleString('zh-CN') ?? EMPTY}
            {value !== undefined && <small>{unit}</small>}
          </strong>
          <span className="overview-metric-note">{note}</span>
        </button>
      ))}
    </section>

    <section aria-label="交易走势与我的委托" className="overview-columns">
      <article className="overview-panel overview-chart p-4 sm:p-5">
        <header className="overview-panel-heading mb-4"><h2><ChartNoAxesCombined aria-hidden />本公司基金 · 达人交易走势</h2>
          <Segmented label="交易走势区间" options={[{value:7,label:'7 天'},{value:30,label:'30 天'},{value:90,label:'90 天'}]} value={span} onChange={setSpan}/></header>
        {products.isError ? <PanelFeedback title="交易走势加载失败" onRetry={()=>void products.refetch()}/> : !products.data ? <Skeleton className="h-64"/> : daily?.length
          ? <CreatorTradingChart plotHeight={190} daily={daily} from={products.data.from} through={products.data.anchorDate}/> : <DataPlaceholder title="区间内暂无已观察交易"/>}
      </article>
      <OverviewWorkbench key={actor} actor={actor}/>
    </section>

    <section aria-label="基金榜单、渠道动态与达人榜单" className="overview-columns">
      <InlineTabBoard
        label="本司基金榜单切换"
        icon={<ListOrdered />}
        value={fundBoardTab}
        onChange={setFundBoardTab}
        tabs={[
          { key: 'inflow', label: `本司基金净流入（近${span}天）` },
          { key: 'holders', label: '达人持仓热度榜' },
        ]}
        moreLink={
          <Link to="/peers" className="inline-flex items-center gap-0.5 text-xs text-ink-tertiary transition-colors hover:text-primary">
            更多 <ChevronRight size={13} aria-hidden="true" />
          </Link>
        }
      >
        {products.isError ? (
          <PanelFeedback title="本司基金榜加载失败" onRetry={() => void products.refetch()} />
        ) : products.isPending ? (
          <Skeleton aria-label="正在加载本司基金榜" className="my-2 h-44" />
        ) : (fundBoardTab === 'inflow' ? topInflowFunds : topHolderFunds).length ? (
          <div className="overflow-x-auto"><table className="overview-fund-table">
            <thead><tr><th scope="col">排名</th><th scope="col">基金名称</th><th scope="col">基金代码</th><th scope="col">{fundBoardTab === 'inflow' ? '净流入' : '持仓达人'}</th></tr></thead>
            <tbody>{(fundBoardTab === 'inflow' ? topInflowFunds : topHolderFunds).map((item, idx) => {
              const net = Number(item.net)
              const tone = fundBoardTab === 'inflow' ? (net > 0 ? INFLOW : net < 0 ? OUTFLOW : '') : ''
              return <tr key={item.code}>
                <td className="tabular">{idx + 1}</td>
                <td><DetailLink to="/fund/$code" params={{ code: item.code }} className="hover:text-primary">{item.name || item.code}</DetailLink></td>
                <td className="tabular text-ink-secondary">{item.code}</td>
                <td className={'tabular font-semibold ' + tone}>{fundBoardTab === 'inflow' ? (net > 0 ? '+' : '') + tradeYuan(net) : num(Number(item.holders), 0) + ' 位'}</td>
              </tr>
            })}</tbody>
          </table></div>
        ) : <DataPlaceholder size="compact" title={fundBoardTab === 'inflow' ? `近 ${span} 天暂无已披露净买入份额` : '当前暂无达人持仓份额记录'} />}

      </InlineTabBoard>

      <div className="overview-panel overview-side">
        {notifications}
        <InlineTabBoard
        icon={<UsersRound />}
        label="关联达人榜单切换"
        value={creatorBoardTab}
        onChange={setCreatorBoardTab}
        tabs={[
          { key: 'holdings', label: '重仓本司达人榜' },
          { key: 'activity', label: '近期实盘打卡' },
        ]}
        moreLink={
          <Link to="/creators" search={{ ownPositions: true }} className="inline-flex items-center gap-0.5 text-xs text-ink-tertiary transition-colors hover:text-primary">
            更多 <ChevronRight size={13} aria-hidden="true" />
          </Link>
        }
      >
        {creatorBoardTab === 'holdings' ? (
          holders.isError ? (
            <PanelFeedback title="持仓达人榜加载失败" onRetry={() => void holders.refetch()} />
          ) : holders.isPending ? (
            <Skeleton aria-label="正在加载持仓达人榜" className="my-2 h-44" />
          ) : topCreators.length ? (
            <ol className="divide-y divide-border">
              {topCreators.map((person, idx) => (
                <li key={person.id} className="flex min-h-[2.875rem] items-center gap-2.5 py-1.5 text-sm">
                  <span className={`figure inline-flex size-5 shrink-0 items-center justify-center rounded text-xs ${rankBadge(idx)}`}>{idx + 1}</span>
                  <div className="min-w-0 flex-1">
                    <DetailLink to="/creators/$creatorId" params={{ creatorId: person.id }} className="block truncate font-medium text-foreground hover:text-primary">
                      {creatorDisplayName(person.name, person.id)}
                    </DetailLink>
                    <span className="text-xs text-ink-tertiary">持有本司 {person.funds.length} 个份额</span>
                  </div>
                  <span className="figure shrink-0 font-semibold text-foreground">{tradeYuan(Number(person.amount))}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="pb-3 text-xs text-ink-secondary">暂无已观察到的本公司持仓达人</p>
          )
        ) : activity.isError ? (
          <PanelFeedback title="近期操作加载失败" onRetry={() => void activity.refetch()} />
        ) : activity.isPending ? (
          <Skeleton aria-label="正在加载近期操作" className="my-2 h-44" />
        ) : recentOps.length ? (
          <ul className="divide-y divide-border">
            {recentOps.map((op, idx) => (
              <li key={`${op.creatorId}-${op.date}-${idx}`} className="flex min-h-[2.875rem] items-center justify-between gap-2.5 py-1.5 text-sm">
                <div className="min-w-0 flex-1">
                  <DetailLink to="/creators/$creatorId" params={{ creatorId: op.creatorId }} className="truncate font-medium text-foreground hover:text-primary">
                    {creatorDisplayName(op.creatorName ?? null, op.creatorId)}
                  </DetailLink>
                  <span className="ml-2 text-xs text-foreground/72">
                    {CREATOR_OPERATION_LABELS[op.type as keyof typeof CREATOR_OPERATION_LABELS] ?? op.type} · {op.fundName || op.fundCode}
                  </span>
                </div>
                <time className="figure shrink-0 text-xs text-ink-tertiary">{op.date}</time>
              </li>
            ))}
          </ul>
        ) : (
          <DataPlaceholder size="compact" title="近 7 天暂无本司基金实盘打卡" />
        )}
        </InlineTabBoard>
      </div>
    </section>

    {detail && !post && <Dialog isOpen aria-label={titles[detail]} width={overlaySize.dialog.data} maxHeight={overlaySize.dialogMaxHeight} padding={0} onOpenChange={close}>
      <DialogHeader title={titles[detail]} hasDivider onOpenChange={close} className="shrink-0 px-4! py-4! sm:px-6! sm:py-5!"
        startContent={<img alt="" src={metricArt[detail]} className="size-10 object-contain" />}
        subtitle={detail === 'products' ? `近 ${span} 天达人交易` + (products.data?.from && products.data.anchorDate ? ` · ${products.data.from} 至 ${products.data.anchorDate}` : '')
          : detail === 'holders' ? holders.data?.date && '持仓快照 · '+holders.data.date
          : detail === 'activity' ? '本公司基金 · 近 7 天' : '本公司相关原帖 · 近 7 天'}/>
      <section className="min-h-0 max-h-[72dvh] overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
        {detail==='products' && (products.isError ? <PanelFeedback title="产品加载失败" onRetry={()=>void products.refetch()}/> : products.data ? <AuthorizedProducts data={products.data}/> : <Skeleton className="h-32"/>)}
        {detail==='holders' && (holders.isError ? <PanelFeedback title="持仓加载失败" onRetry={()=>void holders.refetch()}/> : holders.data ? <><ObservedHoldingChart data={holders.data}/><HolderAudienceChart data={holders.data}/><ObservedHolderList data={holders.data}/></> : <Skeleton className="h-32"/>)}
        {detail==='activity' && (activity.isError ? <PanelFeedback title="操作加载失败" onRetry={()=>void activity.refetch()}/> : activity.data ? <>
          <p className="text-xs text-ink-tertiary">{[activity.data.from,activity.data.through].filter(Boolean).join(' 至 ')}</p><OperationHistory rows={activity.data.rows}/></> : <Skeleton className="h-32"/>)}
        {detail==='sentiment' && <section className="space-y-3">
          <header className="flex items-center justify-between text-sm"><small className="tabular text-ink-tertiary">近 7 天 · {feed.data?.total ?? EMPTY} 篇</small><Link to="/sentiment" search={{view:'company',span:7,sample:false}} className="text-xs text-foreground/72 hover:text-primary hover:underline">舆情看板与处置 ↗</Link></header>
          {feed.isError ? <PanelFeedback title="舆情加载失败" onRetry={()=>void feed.refetch()}/> : !feed.data ? <Skeleton className="h-32"/> : feed.data.items.length
            ? feed.data.items.map(p=><SentimentPostCard key={p.ref} post={p} onOpen={setPost}/>) : <DataPlaceholder title="近 7 天暂无已采集的本公司原帖"/>}
          <details className="rounded-md border border-border p-3 text-sm">
            <summary className="cursor-pointer font-medium">未结舆情处置单 {cases?.length ?? EMPTY}</summary>
            {actions.isError ? <PanelFeedback title="处置单加载失败" onRetry={()=>void actions.refetch()}/> : !cases ? <Skeleton className="h-12"/> :
              cases.length ? <ul className="mt-2 divide-y divide-border">{cases.map(c=><li key={c.id} className="py-2">{c.title}<small className="ml-2 text-ink-tertiary">{c.status==='processing'?'处理中':'待处理'}</small></li>)}</ul> : <DataPlaceholder size="compact" title="暂无待处理的舆情处置单"/>}
          </details>
          {feed.data && feed.data.pages>1 && <Pagination label="本公司舆情分页" page={page} totalPages={feed.data.pages} onChange={setPage}/>}
        </section>}
      </section>
    </Dialog>}
    {post && <SentimentPostDetail post={post} view="company" sample={false} actor={actor} canHandle={false} hasCase={false} creatingCase={false} onClose={()=>setPost(undefined)} onCase={()=>{}} onQuote={()=>{}}/>}
  </>
}
