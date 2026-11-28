import { useMemo, useState } from 'react'
import { Segmented } from '@/components/segmented'
import { EMPTY } from '@/lib/format'
import type { Products } from '@/lib/product-api'
import { HistogramChart } from './histogram-chart'
import { TrendAreaChart } from './trend-area-chart'

type Measure = 'cumulative' | 'net' | 'buy' | 'sell' | 'trades'
const options: { value: Measure; label: string }[] = [
  { value: 'cumulative', label: '累计净买入' },
  { value: 'net', label: '每日净买入' },
  { value: 'buy', label: '每日买入' },
  { value: 'sell', label: '每日卖出' },
  { value: 'trades', label: '每日笔数' },
]
const yuan = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const wan = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
export const formatFlowYuan = (n: number) => yuan.format(n) + ' 元'
export const formatTradeCount = (n: number) => n.toLocaleString('zh-CN') + ' 笔'
const amountTick = (n: number) => (Math.abs(n) >= 10000 ? wan.format(n / 10000) + '万' : wan.format(n))

export function CreatorTradingChart({
  daily,
  from,
  through,
  plotHeight = 336,
}: {
  plotHeight?: number
  daily: Products['dailyFlow']
  from: string | null
  through: string | null
}) {
  const [measure, setMeasure] = useState<Measure>('cumulative')
  const label = options.find(option => option.value === measure)!.label
  const points = useMemo(() => {
    let cumulativeCents: number | null = 0
    return daily.map(day => {
      const raw = day[measure === 'cumulative' ? 'net' : measure]
      let value = raw == null ? null : Number(raw)
      if (measure === 'cumulative') {
        cumulativeCents = cumulativeCents == null || value == null ? null : cumulativeCents + Math.round(value * 100)
        value = cumulativeCents == null ? null : cumulativeCents / 100
      }
      return { time: day.date, value }
    })
  }, [daily, measure])
  const last = points.at(-1)
  const format = measure === 'trades' ? formatTradeCount : formatFlowYuan
  const cumulative = measure === 'cumulative'

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-ink-secondary">{cumulative ? '区间累计净买入' : label + (last ? ' · ' + last.time : '')}</span>
          <h2 className="tabular text-lg font-semibold">{last?.value == null ? EMPTY : format(last.value)}</h2>
        </div>
        <Segmented label="交易走势指标" options={options} value={measure} onChange={setMeasure} className="max-w-full overflow-x-auto" />
      </div>
      {cumulative ? (
        <TrendAreaChart detail data={points} label={label + '走势'} height={plotHeight} formatValue={format} formatAxisValue={amountTick} />
      ) : (
        <HistogramChart
          data={points}
          label={label}
          height={plotHeight}
          formatValue={format}
          positiveColor={measure === 'sell' ? 'var(--negative)' : 'var(--trend-area-line)'}
          formatAxisValue={measure === 'trades' ? formatTradeCount : amountTick}
        />
      )}
      <span className="text-xs text-ink-secondary">
        {from && through ? from + ' 至 ' + through + ' · ' : ''}
        {daily.length} 个有交易记录的日期
      </span>
    </section>
  )
}
