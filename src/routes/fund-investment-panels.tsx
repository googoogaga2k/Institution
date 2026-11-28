import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NavFlowChart, type NavFlowDay } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { PriceChange } from '@/components/price-change'
import { numeric, portfolioReport, type FundTask } from '@/lib/fund-operations'
import { type FundResearch } from '@/lib/fund-research'
import { ResearchPanel, measure } from './fund-detail-ui'
import { EMPTY, num } from '@/lib/format'
import { type Dossier, type DossierCharts } from '@/lib/product-api'
import { choiceClass, solidButton } from './fund-task-dialog'

export const panelClass = 'min-w-0 rounded-lg border border-border bg-card p-5 xl:p-6'
export const fundMetricGrid = 'grid min-w-0 gap-px overflow-hidden rounded-lg border border-border bg-border'
export const fundMetricCell = 'flex min-w-0 flex-col gap-1.5 bg-card px-4 py-3'
export const fundMetricValue = 'figure break-words text-lg font-bold leading-snug text-foreground'
export const lightLink = 'inline-flex items-center gap-1 text-xs font-medium text-foreground/72 transition-colors hover:text-primary hover:underline'
export type StartTask = (seed: FundTask) => void

export function FundPanelHeading({
  icon,
  title,
  action,
}: {
  icon: ReactNode
  title: string
  action?: ReactNode
}) {
  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
      <h2 className="flex items-center gap-2">
        <i className="text-primary" aria-hidden>
          {icon}
        </i>
        <span className="panel-title-art">{title}</span>
      </h2>
      {action}
    </header>
  )
}

const ignoreDate = () => {}
export function TrendMaterial({
  dossier,
  days,
  brief,
  close,
  start,
}: {
  dossier: Dossier
  days: NavFlowDay[]
  brief: string
  close: () => void
  start: StartTask
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return createPortal(
    <dialog
      ref={dialog}
      id="fund-trend-material"
      aria-label="净值与调仓复盘物料预览"
      onClose={close}
      className="fixed inset-0 m-auto w-full max-w-3xl rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/30"
    >
      <style media="print">
        {
          'body:has(#fund-trend-material[open]) > :not(#fund-trend-material){display:none!important} #fund-trend-material[open]{position:static;width:100%;max-width:none;max-height:none;border:0;box-shadow:none;margin:0} #fund-trend-material::backdrop{background:transparent}'
        }
      </style>
      <header className="flex items-start justify-between gap-3">
        <section>
          <small className="text-primary">基金净值与调仓 · {dossier.code}</small>
          <h2 className="my-2 text-xl font-bold">{dossier.name || dossier.code}</h2>
        </section>
        <button className={choiceClass + ' print:hidden'} onClick={() => dialog.current?.close()}>
          关闭预览
        </button>
      </header>
      <p className="my-3 text-xs">{brief}</p>
      <NavFlowChart days={days} onInspect={ignoreDate} onPin={ignoreDate} />
      <p className="mt-4 text-xs text-muted-foreground">金额为公开实盘，单位净值按对应净值日展示。</p>
      <footer className="mt-4 flex justify-end gap-2 print:hidden">
        <button
          className={choiceClass}
          onClick={() => {
            close()
            start({
              title: '净值与调仓复盘物料',
              category: '行情解读',
              deliverable: '基金净值与调仓图与解读',
              platforms: ['公众号'],
              brief,
            })
          }}
        >
          转交内容服务
        </button>
        <button className={solidButton} onClick={() => window.print()}>
          打印 / 保存 PDF
        </button>
      </footer>
    </dialog>,
    document.body,
  )
}

const quarterNumber = (date: string) => Number(date.slice(0, 4)) * 4 + Math.floor((Number(date.slice(5, 7)) - 1) / 3)
const ratioPct = (raw?: string | null) => { const n = numeric(raw); return n == null ? null : n * 100 }

export function FundPortfolioPanel({ charts, research, report }: { charts?: DossierCharts; research?: FundResearch; report: string }) {
  const stored = charts?.stockHoldings ?? []
  const raw = research?.platform.stockReport?.reportDate === report ? research.platform.stockReport : null
  const extra = new Map((raw?.data ?? []).flatMap(r => r?.assetCode ? [[r.assetCode, r] as const] : []))
  const known = new Set(stored.filter(r => r.reportDate === report).map(r => r.stockCode))
  const rows = [...stored, ...(raw?.data ?? []).flatMap((r, i) => !r?.assetCode || known.has(r.assetCode) ? [] : [{
    reportDate: report, rankNo: i + 1, stockName: r.assetName || r.assetCode, stockCode: r.assetCode, weightPct: ratioPct(r.netWorthRatio), marketCode: null,
    industry: r.relatedPlateName ?? null, quoteChangePct: ratioPct(r.priceRatio), quarterChangePct: null, quarterChangeText: null, quoteObserved: research?.platformDate ?? null, tags: [],
  }])]
  const { current, previous, concentration } = portfolioReport(rows, report)
  const stocks = current.filter(r => r.rankNo >= 1 && r.rankNo <= 10)
  const quoteDate = stocks.find(r => r.quoteObserved && numeric(r.quoteChangePct) != null)?.quoteObserved
  return <ResearchPanel plain title="重仓股票" meta={report && '报告期 ' + report}>
    {stocks.length ? <>
      <header className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {concentration != null && <h3 className="text-base font-medium sm:text-lg">前10大重仓股占比 <b className="figure text-xl font-semibold sm:text-2xl">{num(concentration)}%</b></h3>}
        {raw?.assetAnalysis?.analysisText && <small className="rounded bg-primary/8 px-1.5 py-0.5 font-medium text-primary">{raw.assetAnalysis.analysisText}</small>}
        {quoteDate && <small className="text-xs text-(--ink-secondary) sm:ml-auto">行情 {quoteDate}</small>}
      </header>
      <table aria-label="重仓股票明细" className="w-full table-fixed border-separate border-spacing-y-0.5 text-right text-sm tabular-nums">
        <colgroup><col className="w-1/3 sm:w-2/5"/><col/><col/><col/></colgroup>
        <thead className="text-xs text-(--ink-secondary)"><tr>{['股票简称', '涨跌幅', '持仓占比', '较上季度变化'].map((c,i) =>
          <th key={c} scope="col" className={'px-1 pb-2 font-medium sm:px-3 ' + (i === 0 ? 'text-left' : '')}>{c}</th>)}</tr></thead>
        <tbody>{stocks.map(r => {
          const detail = r.stockCode ? extra.get(r.stockCode) : undefined
          const daily = numeric(r.quoteChangePct) ?? ratioPct(detail?.priceRatio)
          const old = r.stockCode ? previous.get(r.stockCode) : undefined
          const before = numeric(old?.weightPct), weight = numeric(r.weightPct) ?? ratioPct(detail?.netWorthRatio)
          const diff = ratioPct(detail?.changeRatio) ?? numeric(r.quarterChangePct) ??
            (old?.reportDate && quarterNumber(report) - quarterNumber(old.reportDate) === 1 && before != null && weight != null ? weight - before : null)
          const tags = [...new Set([detail?.quotationEvent, ...(r.tags ?? [])].filter((t): t is string => !!t))]
          const industry = detail?.relatedPlateName || r.industry
          return <tr key={r.rankNo} className={daily == null || daily === 0 ? 'bg-muted/45' : daily > 0 ? 'bg-positive/5' : 'bg-negative/5'}>
            <th scope="row" className="rounded-l-md py-1.5 pr-1 pl-2 text-left font-medium sm:px-3"><b className="text-sm font-semibold sm:text-base">{r.stockName}</b>
              <small className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-normal text-(--ink-secondary)">
                {industry && <i className="not-italic">{industry}</i>}{r.stockCode}<em className="font-medium text-primary not-italic">{tags.join('、')}</em>
              </small></th>
            <td className="px-1 sm:px-3"><PriceChange value={daily}/></td>
            <td className="px-1 font-medium sm:px-3">{measure(weight, 2, '%')}</td>
            <td className="rounded-r-md px-1 sm:px-3">{detail?.trend === 'N' ? '新增' : diff != null ? <PriceChange value={diff}/> : r.quarterChangeText || EMPTY}</td>
          </tr>
        })}</tbody>
      </table>
    </> : <DataPlaceholder size="compact" title="该报告期暂无重仓股票披露"/>}
  </ResearchPanel>
}
