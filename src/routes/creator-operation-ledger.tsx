import { useEffect, useState } from 'react'
import { ArrowRight, BarChart3, Download, Flame, Search, X } from 'lucide-react'
import { CreatorTrackingCharts } from '@/components/creator-tracking-charts'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { FavoriteButton } from '@/components/favorite-button'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataTablePanel, dataTableLink } from '@/components/layout/data-page'
import { Skeleton } from '@/components/page-skeleton'
import { Segmented } from '@/components/segmented'
import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import type { CreatorDetail, CreatorFeed, CreatorPost, Operation } from '@/lib/creator-api'
import { tradePost } from '@/lib/creator-followup'
import { exportCsv } from '@/lib/export-csv'
import { EMPTY, num } from '@/lib/format'
import { isAlipayPostLink } from '@/lib/sentiment-api'
import { session } from '@/lib/session'
import { amount, money } from './creator-home-overview'
import { confirmedAmount, dayLabel, operationAction, operationActions, operationStatus, type OperationFilter } from './creator-operation-model'

const spans = [7, 30, 90].map(value => ({ value, label: `近${value}天` }))
const PAGE_SIZE = 10
const columns = ['操作日期', '操作', '基金 / 代码', '金额 / 份额', '状态 / 备注', '原帖互动', '同日相关原帖']

function Fund({ code, name, own }: { code: string | null; name: string | null; own: boolean }) {
  return <div className="cp-trade-fund">
    <div className="font-medium text-foreground">
      {code ? <DetailLink to="/fund/$code" params={{ code }}>{name || code}</DetailLink> : name || EMPTY}
    </div>
    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      {code && <span>{code}</span>}
      {own && <span className="rounded bg-primary/10 px-1.5 font-medium text-primary">本公司基金</span>}
    </div>
  </div>
}

function LedgerRow({ row, creatorId, posts, isCompanyFund, onHighlight }: {
  row: Operation; creatorId: string; posts: CreatorPost[]
  isCompanyFund: (code: string | null) => boolean
  onHighlight: (date: string | null) => void
}) {
  const action = operationAction(row)
  const label = operationActions.find(item => item.value === action)?.label ?? '基金操作'
  const status = operationStatus(row)
  const rawType = row.rawType?.trim()
  const note = rawType && ![row.type, status, label, '买入', '定投', '卖出', '转换'].includes(rawType.toLowerCase()) ? rawType : null
  const related = tradePost(creatorId, row, posts)
  const url = related?.targetUrl
  const postUrl = url?.startsWith('https://') || isAlipayPostLink(url) ? url : undefined
  const conversion = action === 'convert' && (row.targetFundCode || row.targetFundName)

  return <tr className="transition-colors hover:bg-accent/35"
    onPointerEnter={() => onHighlight(row.date)} onPointerLeave={() => onHighlight(null)}>
    <td className="whitespace-nowrap text-muted-foreground"><time dateTime={row.date ?? undefined}>{row.date || EMPTY}</time></td>
    <td className="whitespace-nowrap"><span className="cp-op-tag" data-action={action ?? undefined}>{label}</span></td>
    <td><div className="cp-trade-fund-path">
      <Fund code={row.fundCode} name={row.fundName} own={isCompanyFund(row.fundCode)} />
      {conversion && <>
        <ArrowRight size={14} className="mt-0.5 shrink-0 text-muted-foreground" aria-label="转换至" />
        <Fund code={row.targetFundCode} name={row.targetFundName} own={isCompanyFund(row.targetFundCode)} />
      </>}
    </div></td>
    <td data-label="金额 / 份额" className="whitespace-nowrap">
      <div className="font-semibold text-foreground">{money(amount(row.amount))}</div>
      {row.shares != null && <small className="block text-muted-foreground">{row.shares} 份</small>}
      {row.targetAmount != null && <small className="block text-muted-foreground">转入 {money(amount(row.targetAmount))}</small>}
    </td>
    <td data-label="状态 / 备注" className="text-xs text-muted-foreground">
      <span className={status !== '已确认' ? 'rounded bg-pending px-1.5 py-0.5 font-medium text-pending-foreground' : undefined}>{status}</span>
      {note && <small className="mt-0.5 block">{note}</small>}
    </td>
    <td data-label="原帖互动" className="whitespace-nowrap text-xs">
      <div className="inline-flex items-center gap-1">
        <Flame size={13} className="text-positive" aria-hidden="true" />
        {related?.likeCount != null ? `${num(related.likeCount, 0)} 人点赞` : '互动未披露'}
      </div>
      {related?.commentCount != null && <small className="block text-muted-foreground">{num(related.commentCount, 0)} 条评论</small>}
    </td>
    <td data-label="同日相关原帖" className="max-w-xs text-xs">
      {related ? postUrl ? (
        <a href={postUrl} target="_blank" rel="noreferrer" className={dataTableLink + ' line-clamp-2 text-foreground'}>{related.title || '查看原文'}</a>
      ) : (
        <span className="line-clamp-2 text-muted-foreground">{related.title || related.summary}</span>
      ) : <span className="text-muted-foreground">暂无关联原帖</span>}
    </td>
  </tr>
}

export function CreatorOperationLedger({
  rows, name, profile, posts, feed, span, onSpan, isCompanyFund, focusCode, onlyCompany, onlyFund,
  onOnlyFund, selectedDate, onClearDate, actionType, onActionType, query, onQuery, hideAutoInvest,
  page, onPage, onHighlight, clearFilters, openAnalysis, loading, failed, retry,
}: {
  rows: Operation[]; name: string; profile: CreatorDetail; posts: CreatorPost[]; feed?: CreatorFeed
  span: number; onSpan: (span: number) => void; isCompanyFund: (code: string | null) => boolean
  focusCode?: string; onlyCompany: boolean; onlyFund: boolean; onOnlyFund: () => void
  selectedDate: string | null; onClearDate: () => void; actionType: OperationFilter; onActionType: (kind: OperationFilter) => void
  query: string; onQuery: (value: string) => void; hideAutoInvest: boolean
  page: number; onPage: (page: number) => void; onHighlight: (date: string | null) => void; clearFilters: () => void
  openAnalysis: boolean; loading: boolean; failed: boolean; retry: () => void
}) {
  const [analysis, setAnalysis] = useState(openAnalysis)
  useEffect(() => { setAnalysis(openAnalysis) }, [openAnalysis, focusCode])
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(pages, page)
  const first = (current - 1) * PAGE_SIZE
  const visibleRows = rows.slice(first, first + PAGE_SIZE)
  const hasFilters = actionType !== 'all' || query.trim() !== '' || hideAutoInvest || onlyFund
  const range = `近${span}天`
  const summary = loading || failed ? range : `${range}共 ${rows.length} 笔 · 确认买入 ${money(confirmedAmount(rows, true))}`

  function exportTrades() {
    const scope = [onlyFund ? focusCode : null, onlyCompany ? '本公司基金' : null].filter(Boolean).join(' · ') || '可见操作记录'
    exportCsv(name + '-实盘操作流水.csv', ['达人', '观察起日', '观察止日', '产品范围', '日期', '动作', '基金', '基金代码', '金额（元）', '份额', '转入基金', '转入金额（元）', '状态'],
      rows.map(row => [name, selectedDate ?? feed?.from ?? '', selectedDate ?? feed?.through ?? '', scope, row.date ?? '', row.rawType || row.type || '', row.fundName ?? '', row.fundCode ?? '', row.amount ?? '', row.shares ?? '', row.targetFundName ?? '', row.targetAmount ?? '', operationStatus(row)]))
  }

  return <section id="creator-activity" className="cp-activity-ledger min-w-0" aria-label="操作流水明细">
    <DataTablePanel title="操作流水" info="按观察期展示采集记录。同日原帖供核对操作背景，确认金额缺失时合计显示一字线。"
      summary={<div className="cp-ledger-summary">
        <div aria-live="polite" className="figure text-xs text-ink-secondary">
          {selectedDate ? <span className="cp-date-chip" key={selectedDate}>
            {dayLabel(selectedDate)} · {rows.length} 笔{rows.length > 0 && ' · 确认金额 ' + money(confirmedAmount(rows))}
          </span> : summary}
        </div>
        {selectedDate && <button type="button" className="cp-clear-date" onClick={onClearDate}>
          <X size={13} aria-hidden="true" />查看全部日期
        </button>}
      </div>}
      actions={<div className="cp-ledger-filters">
        <TextInput label="搜索基金名称或代码" isLabelHidden placeholder="基金名称或代码" size="sm" hasClear
          startIcon={<Search aria-hidden="true" />} value={query} onChange={onQuery} />
        <Segmented<OperationFilter> label="操作类型" value={actionType} onChange={onActionType}
          options={[{ value: 'all', label: '全部操作' }, ...operationActions.filter(item => !hideAutoInvest || item.value !== 'auto_invest')]} />
      </div>}
      toolbar={<div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="观察时间范围" value={span} options={spans} onChange={onSpan} />
          {focusCode && <button type="button" className="cp-pill" aria-pressed={onlyFund} onClick={onOnlyFund}>仅看当前基金</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button label="加减仓分析" size="sm" variant={analysis ? 'primary' : 'ghost'} icon={<BarChart3 size={14} aria-hidden="true" />}
            onClick={() => setAnalysis(!analysis)} />
          {session.get()?.account.export && <Button label="导出流水" size="sm" variant="secondary"
            icon={<Download size={14} aria-hidden="true" />} isDisabled={!rows.length} onClick={exportTrades} />}
          <FavoriteButton kind="creator" id={profile.id} name={name} showLabel />
        </div>
      </div>}
    >
      {failed ? <div className="p-4"><PanelFeedback title="操作记录加载失败" onRetry={retry} /></div> :
        loading ? <div className="p-4"><Skeleton className="h-40 w-full rounded-xl" /></div> :
        !rows.length ? <div className="p-4">
          <DataPlaceholder size="compact" title={selectedDate ? dayLabel(selectedDate) + '无符合条件的基金操作' :
            hasFilters || onlyCompany ? '当前筛选条件下暂无已采集操作' : `${range}暂无已采集操作`}
            actions={selectedDate ? <Button label="恢复查看全部流水" size="sm" variant="secondary" onClick={onClearDate} /> :
              hasFilters ? <Button label="清除筛选" size="sm" variant="secondary" onClick={clearFilters} /> :
                span < 90 ? <Button label="切换至近90天" size="sm" variant="ghost" onClick={() => onSpan(90)} /> : undefined} />
        </div> :
        <section className="table-scroll cp-trade-scroll" role="region" tabIndex={0} aria-label="逐笔操作流水">
          <table className="cp-ledger w-full border-collapse text-left">
            <thead><tr>{columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{visibleRows.map(row => <LedgerRow key={row.id} row={row} creatorId={profile.id} posts={posts}
              isCompanyFund={isCompanyFund} onHighlight={onHighlight} />)}</tbody>
          </table>
        </section>}

      {pages > 1 && <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/65 px-4 py-2.5 text-xs text-muted-foreground">
        <span className="figure">显示第 {first + 1}–{Math.min(first + PAGE_SIZE, rows.length)} 笔（共 {rows.length} 笔记录）</span>
        <Pagination label="操作流水分页" variant="compact" size="sm" page={current} totalPages={pages} onChange={onPage} />
      </footer>}

      {analysis && feed && <section id="creator-fund-analysis" className="border-t border-border/75 p-4">
        <CreatorTrackingCharts key={focusCode} creatorId={profile.id} holdings={profile.holdings}
          feed={{ ...feed, rows: rows.filter(row => operationStatus(row) === '已确认') }} preferred={focusCode} />
      </section>}
    </DataTablePanel>
  </section>
}
