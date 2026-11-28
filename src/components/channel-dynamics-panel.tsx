import { Fragment, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ArrowUpRight, ChevronDown, ChevronUp, FileText, X } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { InlineDisclosure } from '@/components/inline-disclosure'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataTablePanel } from '@/components/layout/data-page'
import { Skeleton } from '@/components/page-skeleton'
import { channelQueries, type DynamicItem } from '@/lib/channel-api'
import { platformLabel } from '@/components/platform-icon'

const coverageLabels = {full:'完整',partial:'部分取得',missing:'未取得',observed:'已取得位置记录',stale:'本期未更新'} as const

const SPAN_OPTIONS = [
  { value: 7, label: '本周' },
  { value: 14, label: '近 14 天' },
  { value: 30, label: '近 30 天' },
] as const

const SCOPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'ours', label: '本公司基金' },
  { value: 'peers', label: '关注的同业基金' },
] as const

function kindBadge(item: DynamicItem) {
  if (item.kind === 'shelf') return '页面位置变化'
  return '榜单变化'
}

export function ChannelDynamicsPanel({ initialFund, initialChannel, initialEvent }: { initialFund?: string; initialChannel?: string; initialEvent?: string }) {
  const navigate = useNavigate()
  const [span, setSpan] = useState<number>(7)
  const [scope, setScope] = useState<'all' | 'ours' | 'peers'>('all')
  const [channel, setChannel] = useState(initialChannel ?? '')
  const [fund, setFund] = useState<string>(initialFund ?? '')
  const [selected, setSelected] = useState<DynamicItem | null>(null)
  const [judgement, setJudgement] = useState('')

  const query = useQuery(
    channelQueries.dynamics({
      span,
      scope,
      channel: channel || undefined,
      fund: fund.trim() || undefined,
    }),
  )

  const opened = useRef(false)
  const [page,setPage]=useState(1)
  const pageCount=Math.max(1,Math.ceil((query.data?.events.length ?? 0)/25))
  const visiblePage=Math.min(page,pageCount)
  useEffect(() => { setPage(1) },[span,scope,channel,fund])
  useEffect(() => {
    if (!opened.current && initialEvent && query.data) {
      const match=query.data.events.find(event=>event.id===initialEvent)
      if (match) {setSelected(match);opened.current=true}
    }
  },[initialEvent,query.data])

  const channels = Object.keys(query.data?.channels ?? (channel ? { [channel]: channel } : {}))
  const channelName = (code: string) => query.data?.channels?.[code] ?? platformLabel(code)

  function quoteToOrder(item: DynamicItem) {
    const citation = [
      `【渠道动态引用】${channelName(item.channel)} › ${item.location}`,
      `数据日期：${item.statDate}${item.previousDate ? `（对比日期：${item.previousDate}）` : ''}`,
      `产品：${item.fundName || item.fundCode || '—'}${item.fundCode ? `（${item.fundCode}）` : ''}`,
      `变化：${item.changeSummary}（${item.prevValue} → ${item.currValue}）`,
      judgement.trim() ? `补充说明：${judgement.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    setSelected(null)
    setJudgement('')
    void navigate({
      to: '/account',
      search: {
        create: true,
        fund: item.isUs && item.fundCode ? item.fundCode : undefined,
        subject: `${item.fundName || item.fundCode || '渠道动态'} · ${kindBadge(item)}`,
        marketCitation: citation,
      },
      state: {
        fundOrder: {
          category: '',
          deliverable: '',
          platforms: item.channel ? [item.channel] : [],
          description: citation,
          instructions: '',
        },
      },
    })
  }

  return (
    <section aria-label="渠道动态" className="space-y-4">
      {/* 筛选条 */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
        <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5">
          {SPAN_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSpan(opt.value)}
              className={`rounded-md px-2.5 py-1 font-medium ${span === opt.value ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-border/70 bg-muted/40 p-0.5">
          {SCOPE_OPTIONS.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setScope(opt.value)}
              className={`rounded-md px-2.5 py-1 font-medium ${scope === opt.value ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          aria-label="筛选渠道"
          value={channel}
          onChange={e => setChannel(e.target.value)}
          className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs"
        >
          <option value="">全部渠道</option>
          {channels.map(ch => (
            <option key={ch} value={ch}>
              {channelName(ch)}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label="筛选基金代码或名称"
          placeholder="输入基金代码或名称筛选"
          value={fund}
          onChange={e => setFund(e.target.value)}
          className="h-8 w-48 rounded-lg border border-border bg-background px-2.5 text-xs"
        />
      </div>

      {query.isPending ? (
        <Skeleton className="h-52" />
      ) : query.isError ? (
        <PanelFeedback title="渠道动态读取失败" onRetry={() => void query.refetch()} />
      ) : !query.data?.connected ? (
        <DataPlaceholder title={query.data?.note || '暂无渠道采集数据'} />
      ) : (
        <>
          <DataTablePanel
            title="渠道动态"
            meta={`${query.data.fromDate} 至 ${query.data.throughDate} · 共 ${query.data.events.length} 条有效变化`}
          >
            {query.data.events.length === 0 ? (
              <DataPlaceholder size="compact" title="当前筛选范围内暂无可核实的变化" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-accent/45 text-muted-foreground">
                      <th scope="col" className="px-3.5 py-2.5 text-left font-medium">数据日期</th>
                      <th scope="col" className="px-3.5 py-2.5 text-left font-medium">基金及份额</th>
                      <th scope="col" className="px-3.5 py-2.5 text-left font-medium">归属</th>
                      <th scope="col" className="px-3.5 py-2.5 text-left font-medium">渠道与位置</th>
                      <th scope="col" className="px-3.5 py-2.5 text-left font-medium">变化</th>
                      <th scope="col" className="px-3.5 py-2.5 text-right font-medium">当时记录</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/65">
                    {query.data.events.slice((visiblePage - 1) * 25, visiblePage * 25).map(item => {
                      const isExpanded = selected?.id === item.id
                      return (
                        <Fragment key={item.id}>
                          <tr className="hover:bg-muted">
                            <td className="figure whitespace-nowrap px-3.5 py-2.5">
                              <div className="font-medium text-foreground">{item.statDate}</div>
                              {item.previousDate && <div className="text-[11px] text-ink-tertiary">对比 {item.previousDate}</div>}
                            </td>
                            <td className="px-3.5 py-2.5">
                              {item.fundCode ? (
                                <DetailLink to="/fund/$code" params={{ code: item.fundCode }} className="font-medium text-primary hover:underline">
                                  {item.fundName || item.fundCode}
                                </DetailLink>
                              ) : (
                                <div className="font-medium text-foreground">{item.fundName || '—'}</div>
                              )}
                              {item.fundCode && <div className="font-mono text-[11px] text-ink-tertiary">{item.fundCode}</div>}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span
                                className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${
                                  item.isUs ? 'border-primary/25 bg-primary/10 text-primary' : 'border-border bg-muted text-foreground/72'
                                }`}
                              >
                                {item.isUs ? '本公司基金' : item.owner || '关注的基金公司'}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span className="mr-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {kindBadge(item)}
                              </span>
                              <span className="text-foreground">{channelName(item.channel)} › {item.location}</span>
                            </td>
                            <td className="px-3.5 py-2.5 font-medium text-foreground">{item.changeSummary}</td>
                            <td className="px-3.5 py-2.5 text-right">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() => {
                                  setSelected(isExpanded ? null : item)
                                  setJudgement('')
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent"
                              >
                                {isExpanded ? '收起记录' : '查看当时记录'}
                                {isExpanded ? <ChevronUp size={12} aria-hidden /> : <ChevronDown size={12} aria-hidden />}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-surface-subtle">
                              <td colSpan={6} className="p-0">
                                <InlineDisclosure open>
                                  <div className="space-y-3 border-t border-border p-4 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-4">
                                        <span>
                                          <span className="text-muted-foreground">对比期（{item.previousDate || '无上期'}）：</span>
                                          <strong className="text-foreground">{item.prevValue}</strong>
                                        </span>
                                        <span>
                                          <span className="text-muted-foreground">本期（{item.statDate}）：</span>
                                          <strong className="text-primary">{item.currValue}</strong>
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        aria-label="关闭当时记录"
                                        onClick={() => setSelected(null)}
                                        className="inline-flex items-center gap-1 text-ink-tertiary hover:text-foreground"
                                      >
                                        <X size={14} aria-hidden /> 收起
                                      </button>
                                    </div>
                                    {item.snapshotRows.length > 0 && (
                                      <div className="overflow-hidden rounded-lg border border-border bg-card">
                                        <table className="w-full border-collapse text-xs">
                                          <thead>
                                            <tr className="bg-muted text-muted-foreground">
                                              <th className="px-3 py-1.5 text-left font-medium">期次</th>
                                              <th className="px-3 py-1.5 text-left font-medium">位置 / 名次</th>
                                              <th className="px-3 py-1.5 text-left font-medium">基金</th>
                                              <th className="px-3 py-1.5 text-left font-medium">采集时间</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-border/60">
                                            {item.snapshotRows.map((row, idx) => (
                                              <tr key={idx}>
                                                <td className="px-3 py-1.5 text-muted-foreground">{row.period}</td>
                                                <td className="figure px-3 py-1.5 font-medium">
                                                  {row.rankNo != null ? `第 ${row.rankNo} 位` : '—'}
                                                </td>
                                                <td className="px-3 py-1.5">
                                                  {row.fundName || row.fundCode || '—'}
                                                  {row.fundCode && <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{row.fundCode}</span>}
                                                </td>
                                                <td className="px-3 py-1.5">{row.capturedAt || '—'}</td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                      <input
                                        type="text"
                                        maxLength={300}
                                        value={judgement}
                                        onChange={e => setJudgement(e.target.value)}
                                        placeholder="委托说明（选填，例如：建议结合本周排名变动规划内容）"
                                        className="h-8 min-w-64 flex-1 rounded-md border border-border bg-card px-2.5 text-xs"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => quoteToOrder(item)}
                                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                      >
                                        <FileText size={13} aria-hidden />
                                        据此发起委托
                                        <ArrowUpRight size={13} aria-hidden />
                                      </button>
                                    </div>
                                  </div>
                                </InlineDisclosure>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </DataTablePanel>
          {pageCount>1 && <nav aria-label="渠道动态分页" className="flex items-center justify-end gap-3 text-sm">
            <button disabled={visiblePage===1} onClick={()=>setPage(visiblePage-1)}>上一页</button>
            <small>{visiblePage} / {pageCount}</small>
            <button disabled={visiblePage===pageCount} onClick={()=>setPage(visiblePage+1)}>下一页</button>
          </nav>}

          {/* 数据覆盖（不计入变化数） */}
          {(query.data.coverageIssues.length > 0 || query.data.boardCoverage.length > 0) && (
            <section aria-label="采集情况" className="rounded-lg border border-border bg-card p-4 text-xs">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <AlertTriangle size={14} className="text-pending-foreground" />
                  <span>采集情况</span>
                </div>
                <span className="text-ink-tertiary">共 {query.data.coverageIssues.length} 条待核对</span>
              </div>

              {query.data.coverageIssues.length > 0 && (
                <ul className="mb-3 divide-y divide-border rounded-md border border-pending-foreground/25 bg-pending px-3">
                  {query.data.coverageIssues.map(issue => (
                    <li key={issue.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <span className="font-medium text-foreground">
                          {issue.statDate} · {issue.fundName || issue.fundCode} · {channelName(issue.channel)} › {issue.location}
                        </span>
                        <p className="text-foreground/72">{issue.changeSummary}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelected(issue)}
                        className="text-foreground/72 transition-colors hover:text-primary hover:underline"
                      >
                        查看当时记录
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-2">
                {query.data.boardCoverage.map(cov => (
                  <span
                    key={`${cov.channel}-${cov.boardCode}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1"
                  >
                    <span className="font-medium text-foreground">{channelName(cov.channel)} › {cov.boardName || cov.boardCode}</span>
                    <span className="text-ink-tertiary">
                      数据日期 {cov.statDate || '未取得'}{cov.previousDate ? ` / 对比日期 ${cov.previousDate}` : ''}
                    </span>
                    <span className={cov.completeness === 'full' ? 'text-negative' : 'text-pending-foreground'}>
                      {coverageLabels[cov.completeness]}
                    </span>
                  </span>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  )
}
