import { Users, Wallet } from 'lucide-react'
import { ValueBar } from '@/components/charts'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { DataTablePanel } from '@/components/layout/data-page'
import { Amount, Count, MetricCard, MetricStrip } from '@/components/metric-strip'
import { wan } from '@/data/market'
import { EMPTY, tradeYuan } from '@/lib/format'
import type { HoldingAmount, HoldingSummary } from '@/lib/product-api'
import { creatorDisplayName } from '@/lib/creator-labels'

export function AmountConcentration({
  items,
  total,
  by,
}: {
  items: HoldingAmount[]
  total: number
  by: 'fund' | 'creator'
}) {
  if (!Number.isFinite(total) || total <= 0) return null
  const top = items
    .map(item => Number(item.amount))
    .filter(amount => Number.isFinite(amount) && amount > 0)
    .sort((a, b) => b - a)
    .slice(0, 3)
  if (!top.length) return null
  const amount = top.reduce((sum, value) => sum + value, 0)
  if (amount - total > 0.01) return null
  const share = Math.min(1, amount / total)
  const label = `前 ${top.length} ${by === 'fund' ? '只基金' : '位达人'}占比`

  return (
    <div className="ml-auto flex max-w-40 flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs leading-4 text-ink-secondary">
        <span>{label}</span>
        <span className="tabular">{(share * 100).toFixed(1)}%</span>
      </div>
      <ValueBar label={label} value={share} max={1} />
    </div>
  )
}

export function ProductHoldingMetrics({ summary }: { summary: HoldingSummary }) {
  const total = Number(summary.amount)
  const date = summary.date
  return (
    <MetricStrip columns={2} label="产品持仓构成" className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-1">
      <MetricCard
        icon={<Wallet />}
        label="已观察持仓市值"
        value={summary.amount === null ? EMPTY : <Amount value={total} />}
        note={`${date} · ${summary.funds.length} 只基金`}
        extra={<AmountConcentration items={summary.funds} total={total} by="fund" />}
      />
      <MetricCard icon={<Users />} label="持仓达人" value={<Count value={summary.holderCount} unit="人" />} note={`${date} · 跨基金去重`} />
    </MetricStrip>
  )
}

export function ProductHoldingDistribution({ summary }: { summary: HoldingSummary }) {
  const total = Number(summary.amount)
  const funds = summary.funds.slice(0, 5)
  return (
    <figure className="m-0 min-w-0">
      <figcaption className="mb-2 text-xs text-muted-foreground">持仓前 {funds.length} 只 · 占已观察持仓</figcaption>
      <ul className="space-y-2">
        {funds.map(fund => {
          const name = fund.name ?? fund.id
          const amount = Number(fund.amount)
          const share = amount / total
          return (
            <li
              key={fund.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-xs sm:grid-cols-[minmax(8rem,1fr)_minmax(4rem,2fr)_8.5rem]"
            >
              <DetailLink to="/fund/$code" params={{ code: fund.id }} title={name} className="truncate hover:text-primary">
                {name}
              </DetailLink>
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-auto">
                <ValueBar label={`${name}占已观察持仓比例`} value={share} max={1} />
              </div>
              <div className="tabular flex justify-end gap-2 whitespace-nowrap">
                <data value={amount}>{tradeYuan(amount)}</data>
                <span className="min-w-10 text-right text-muted-foreground">{(share * 100).toFixed(1)}%</span>
              </div>
            </li>
          )
        })}
      </ul>
    </figure>
  )
}

export function CompanyHoldingCharts({ summary }: { summary: HoldingSummary }) {
  const max = Math.max(0, ...summary.platforms.map(platform => platform.creators))
  return (
    <section className="grid gap-4 border-t border-border py-5 lg:grid-cols-2" aria-label="公司达人持仓">
      {max > 0 && (
        <DataTablePanel title="达人平台分布" meta={summary.date}>
          <ul className="space-y-2 p-4 text-xs">
            {summary.platforms.map(item => (
              <li key={item.name} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1">
                <strong className="font-medium">{item.name}</strong>
                <ValueBar label={`${item.name}持仓达人`} value={item.creators} max={max} />
                <data value={item.creators} className="tabular">
                  {item.creators} 人
                </data>
                <small className="col-span-3 text-right text-muted-foreground">{item.holdings} 笔持仓</small>
              </li>
            ))}
          </ul>
        </DataTablePanel>
      )}
      {summary.topHolders.length > 0 && (
        <DataTablePanel title="达人持仓前 5" meta={summary.date}>
          <ul className="space-y-2 p-4 text-xs">
            {summary.topHolders.map(item => (
              <li key={item.id} className="grid grid-cols-[minmax(4rem,auto)_1fr_auto] items-center gap-x-3">
                <strong className="font-medium">{creatorDisplayName(item.name, item.id)}</strong>
                <ValueBar
                  label={`${creatorDisplayName(item.name, item.id)}持仓市值`}
                  value={Number(item.amount)}
                  max={Number(summary.topHolders[0].amount)}
                />
                <data value={String(item.amount)} className="tabular">
                  {wan(Number(item.amount))}
                </data>
              </li>
            ))}
          </ul>
        </DataTablePanel>
      )}
    </section>
  )
}
