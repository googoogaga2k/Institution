import { useMemo } from 'react'
import { ValueBar } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { Card } from '@/components/ui/card'
import { tradeYuan } from '@/lib/format'
import type { Products } from '@/lib/product-api'
import { INFLOW, OUTFLOW } from '@/lib/tone'
import { cn } from '@/lib/utils'

type ProductRow = Products['rows'][number]
export type ProductPeriod = { span: number; from?: string | null; through?: string | null }
export type NetDirection = 'in' | 'out'

export function productNet(row: ProductRow): number | null {
  return row.net == null || !Number.isFinite(Number(row.net)) ? null : Number(row.net)
}

export function matchesNet(net: number | null, direction: NetDirection) {
  return net !== null && (direction === 'in' ? net > 0 : net < 0)
}

export const productNetTone = (value: number | null) =>
  value == null || value === 0 ? 'text-muted-foreground' : value > 0 ? INFLOW : OUTFLOW

export function ProductNetAmount({ row, period, className }: {
  row: ProductRow
  period: ProductPeriod
  className?: string
}) {
  const value = productNet(row)
  const label = tradeYuan(value, true)
  const { span, from, through } = period
  const style = cn('tabular whitespace-nowrap', productNetTone(value), className)
  if (!(row.tradeCount > 0 && from && through)) return <span className={style}>{label}</span>

  return (
    <DetailLink
      to="/fund/$code/ops"
      params={{ code: row.code }}
      search={{ from, through }}
      aria-label={`${row.name ?? row.code} ${row.code}近 ${span} 天净买入 ${label}，查看操作明细`}
      className={cn('rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring', style)}
    >
      {label}
    </DetailLink>
  )
}

export function ProductContributions({ rows, period }: { rows: ProductRow[]; period: ProductPeriod }) {
  const { leaders, hasKnownValue } = useMemo(() => {
    const netRows = rows
      .flatMap(row => {
        const net = productNet(row)
        return net === null ? [] : [{ row, net }]
      })
      .sort((a, b) => b.net - a.net)
    const leaders = [
      ...netRows.filter(item => item.net < 0).slice(-3).reverse(),
      ...netRows.filter(item => item.net > 0).slice(0, 3),
    ]
    return { leaders, hasKnownValue: netRows.length > 0 }
  }, [rows])
  const scale = Math.max(0, ...leaders.map(item => Math.abs(item.net))) || 1

  return (
    <Card padding={3} className="shrink-0">
      <figure className="m-0 flex min-w-0 flex-col gap-1">
        <figcaption className="flex flex-wrap items-center justify-between gap-1">
          <h2 className="text-sm font-semibold">近 {period.span} 天净买入贡献</h2>
          <span className="text-xs text-ink-secondary">按净买入和净卖出各取前 3 只</span>
        </figcaption>
        {leaders.length === 0 ? (
          <DataPlaceholder title={hasKnownValue ? '可计算的基金净额均为 0' : '区间内暂无可计算的净买入'} />
        ) : (
          <ul className="m-0 list-none p-0">
            <li aria-hidden className="flex items-center gap-2 pb-0.5 text-xs text-muted-foreground">
              <span className="basis-1/3 sm:basis-1/4" />
              <div className="flex min-w-0 flex-1 justify-between">
                <span className={OUTFLOW}>净卖出</span>
                <span className={INFLOW}>净买入</span>
              </div>
              <span className="w-20 shrink-0 sm:w-28" />
            </li>
            {leaders.map(({ row, net }) => (
              <li key={row.code} className="flex h-7 items-center gap-2 text-xs">
                <DetailLink
                  to="/fund/$code"
                  params={{ code: row.code }}
                  title={`${row.name ?? row.code} ${row.code}`}
                  className="min-w-0 basis-1/3 truncate rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-ring sm:basis-1/4"
                >
                  {row.name ?? row.code}
                </DetailLink>
                <ValueBar value={net} max={scale} diverging className="flex-1" />
                <ProductNetAmount row={row} period={period} className="w-20 shrink-0 text-right font-medium sm:w-28" />
              </li>
            ))}
          </ul>
        )}
      </figure>
    </Card>
  )
}
