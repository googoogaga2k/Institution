import { useState } from 'react'
import { ValueBar } from '@/components/charts'
import { DataTablePanel } from '@/components/layout/data-page'
import { PriceChange } from '@/components/price-change'
import { Button } from '@/components/ui/button'
import { Table, pixel, proportional, type TableColumn } from '@/components/ui/data-table'
import { Selector } from '@/components/ui/select'
import { EMPTY, num, rank, yi } from '@/lib/format'
import type { DossierCharts } from '@/lib/product-api'
import { cn } from '@/lib/utils'

export function hasFundStructure(charts: DossierCharts | undefined) {
  return (
    charts?.scaleQuarters.some(row => Number(row.amountYuan) > 0) ||
    charts?.investor?.institutionPct != null ||
    charts?.investor?.personalPct != null ||
    charts?.investor?.totalShares != null
  )
}

export function FundStructure({ charts }: { charts: DossierCharts }) {
  const scale = charts.scaleQuarters.filter(row => Number(row.amountYuan) > 0)
  const maxScale = Math.max(0, ...scale.map(row => Number(row.amountYuan)))
  const investor = charts.investor
  const shares = investor?.totalShares != null ? num(Number(investor.totalShares), 0) : null
  const groups = investor
    ? [
        { label: '机构', pct: investor.institutionPct },
        { label: '个人', pct: investor.personalPct },
      ].filter(group => group.pct != null)
    : []

  return (
    <aside className="flex min-w-0 flex-col gap-3">
      {scale.length > 0 && (
        <DataTablePanel title="季度规模">
          <ul className="space-y-2.5 p-4 text-xs tabular">
            {scale.map(row => (
              <li key={row.date} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1">
                <time className="text-muted-foreground" dateTime={row.date}>
                  {row.date.slice(0, 7)}
                </time>
                <ValueBar label={`${row.date} 规模`} value={Number(row.amountYuan)} max={maxScale} />
                <data value={String(row.amountYuan)}>{yi(Number(row.amountYuan) / 1e8, 2)} 亿</data>
                {row.changeText && <small className="col-start-2 col-span-2 text-right text-muted-foreground">{row.changeText}</small>}
              </li>
            ))}
          </ul>
        </DataTablePanel>
      )}
      {investor && (groups.length > 0 || shares) && (
        <DataTablePanel title="基金持有人结构" meta={investor.holderDate ? `披露期 ${investor.holderDate}` : undefined}>
          <div className="flex flex-col gap-2 p-4">
            <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-2.5 text-xs tabular">
              {groups.map(group => (
                <InvestorShare key={group.label} label={group.label} value={Number(group.pct)} />
              ))}
            </dl>
            {shares && <span className="tabular text-xs text-ink-secondary">总份额 {shares} 份</span>}
          </div>
        </DataTablePanel>
      )}
    </aside>
  )
}

function InvestorShare({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        <ValueBar label={`${label}投资者占比`} value={value} max={100} />
      </dd>
      <dd className="text-right">{num(value)}%</dd>
    </>
  )
}

export function FundPeerRanks({ charts }: { charts: DossierCharts }) {
  return (
    <section id="ranks" className="scroll-mt-28 pb-7">
      <DataTablePanel title="同类排名" meta={charts.captureDate ? `采集于 ${charts.captureDate}` : undefined}>
        <ul className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3 lg:grid-cols-5">
          {charts.returns.map(row => {
            const value = row.pct == null || row.pct === '' ? NaN : Number(row.pct)
            const tint = !Number.isFinite(value) ? undefined : value > 0 ? 'bg-positive/10' : value < 0 ? 'bg-negative/10' : undefined
            return (
              <li key={row.periodKey} className="bg-card">
                <dl className={cn('h-full space-y-1 px-4 py-3 tabular', tint)}>
                  <dt className="text-xs text-muted-foreground">{row.label ?? row.periodKey}</dt>
                  <dd className="text-base font-semibold">
                    <PriceChange value={value} />
                  </dd>
                  <dd className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground">
                    <small>
                      同类 <PriceChange value={row.peerAvgPct == null ? null : Number(row.peerAvgPct)} />
                    </small>
                    <small>{rank(row.rankNo, row.rankCount)}</small>
                  </dd>
                </dl>
              </li>
            )
          })}
        </ul>
      </DataTablePanel>
    </section>
  )
}

type Holding = DossierCharts['stockHoldings'][number]
const UNKNOWN_REPORT = 'unknown'
const MARKET_LABELS: Record<string, string> = { SH: '沪市', SZ: '深市', HK: '港股', BJ: '北交所' }

export function FundTopHoldings({ rows }: { rows: Holding[] }) {
  const [pickedReport, setPickedReport] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const byReport = new Map<string, Holding[]>()
  for (const row of rows) {
    const key = row.reportDate ?? UNKNOWN_REPORT
    const items = byReport.get(key) ?? []
    if (!items.some(item => item.rankNo === row.rankNo)) items.push(row)
    byReport.set(key, items)
  }
  const reports = [...byReport.keys()].sort((a, b) => {
    if (a === UNKNOWN_REPORT) return 1
    if (b === UNKNOWN_REPORT) return -1
    return b.localeCompare(a)
  })
  const report = pickedReport && byReport.has(pickedReport) ? pickedReport : reports[0]
  const holdings = (byReport.get(report) ?? []).sort((a, b) => a.rankNo - b.rankNo)
  const top = holdings.filter(row => row.rankNo >= 1 && row.rankNo <= 10)
  const completeTop = top.length === 10 && top.every(row => row.weightPct !== null && Number.isFinite(Number(row.weightPct)))
  const total = completeTop ? top.reduce((sum, row) => sum + Number(row.weightPct), 0) : null
  const maxWeight = Math.max(0, ...rows.map(row => Number(row.weightPct)).filter(Number.isFinite))
  const visible = expanded ? holdings : top
  const columns: TableColumn<Holding>[] = [
    { key: 'rankNo', header: '名次', width: pixel(64), align: 'end' },
    {
      key: 'stockName',
      header: '股票',
      width: proportional(2, { minWidth: 126 }),
      renderCell: row => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-medium">{row.stockName}</span>
          {(row.stockCode || row.marketCode) && (
            <span className="tabular text-xs text-ink-tertiary">
              {[row.stockCode, row.marketCode && (MARKET_LABELS[row.marketCode] ?? row.marketCode)].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      ),
    },
    ...(visible.some(row => row.industry)
      ? [
          {
            key: 'industry',
            header: '行业',
            width: proportional(1, { minWidth: 90 }),
            renderCell: (row: Holding) => row.industry ?? EMPTY,
          },
        ]
      : []),
    {
      key: 'weightPct',
      header: '占基金净值比例',
      width: proportional(2, { minWidth: 150 }),
      align: 'end',
      renderCell: row => (
        <div className="flex items-center justify-end gap-3">
          {row.weightPct !== null && maxWeight > 0 && (
            <div className="hidden flex-1 flex-col sm:flex">
              <ValueBar label={`${row.stockName}持仓权重`} value={Number(row.weightPct)} max={maxWeight} />
            </div>
          )}
          <span className="tabular min-w-14 text-right">{row.weightPct === null ? EMPTY : `${num(Number(row.weightPct))}%`}</span>
        </div>
      ),
    },
  ]
  return (
    <DataTablePanel
      title={expanded ? '已披露股票持仓' : '前十大重仓股'}
      meta={reports.length < 2 ? (report === UNKNOWN_REPORT ? '报告期未披露' : `报告期 ${report}`) : undefined}
      actions={
        reports.length > 1 && (
          <Selector
            label="持仓报告期"
            value={report}
            size="sm"
            variant="secondary"
            isLabelHidden
            options={reports.map(value => ({ value, label: value === UNKNOWN_REPORT ? '报告期未披露' : value }))}
            onChange={value => {
              setPickedReport(value)
              setExpanded(false)
            }}
          />
        )
      }
    >
      {total !== null && (
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-xs">
          <span className="text-ink-secondary">前十大合计</span>
          <span className="tabular font-semibold">{num(total, 2)}%</span>
        </div>
      )}
      <Table aria-label={expanded ? '已披露股票持仓' : '前十大重仓股'} data={visible} columns={columns} idKey="rankNo" density="compact" dividers="rows" />
      {holdings.length > top.length && (
        <div className="border-t border-border px-4 py-2">
          <Button
            label={expanded ? '收起至前十大' : `展开全部 ${holdings.length} 只已披露持仓`}
            aria-expanded={expanded}
            size="sm"
            variant="ghost"
            onClick={() => setExpanded(value => !value)}
          />
        </div>
      )}
    </DataTablePanel>
  )
}
