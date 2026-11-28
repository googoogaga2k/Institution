import { useMemo } from 'react'
import { TimeSeriesChart, type ChartPoint } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { num } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import type { DossierCharts, NavSeries } from '@/lib/product-api'

type BehaviorData = Pick<DossierCharts, 'behavior' | 'holderNav' | 'holderYield'>

function valuesByDate(points: DossierCharts['holderNav'], multiplier = 1) {
  const values = new Map<string, number>()
  for (const point of points) {
    const value = numeric(point.v)
    if (value != null) values.set(point.d, value * multiplier)
  }
  return values
}

export function useHolderBuyPoints(charts: BehaviorData | undefined, negative: boolean, bucket = '', history?: NavSeries) {
  const nav = useMemo(() => {
    const observed = valuesByDate(charts?.holderNav ?? [])
    const from = charts?.holderYield[0]?.d
    const through = charts?.holderYield.at(-1)?.d
    if (from && through) for (const point of history?.points ?? []) {
      const value = numeric(point.unitNav)
      if (value != null && point.date >= from && point.date <= through && !observed.has(point.date)) {
        observed.set(point.date, value)
      }
    }
    return observed
  }, [charts?.holderNav, charts?.holderYield, history])
  const published = useMemo(() => valuesByDate(charts?.holderYield ?? [], 100), [charts?.holderYield])
  return useMemo(() => {
    const groups = (charts?.behavior ?? []).filter(row => row.negative === negative)
    const selected = bucket ? groups.filter(row => String(row.index) === bucket) : groups
    const byDate = new Map<string, string[]>()
    for (const row of selected) {
      for (const date of new Set(row.buyPoints)) {
        byDate.set(date, [...(byDate.get(date) ?? []), row.label])
      }
    }
    return { negative, groups, selected, byDate, dates: [...byDate.keys()].sort(), nav, published }
  }, [charts?.behavior, negative, bucket, nav, published])
}

const formatNav = (v: number) => num(v, 4) + ' 元'
const formatAxisNav = (v: number) => num(v, 2)
export function FundHolderBuyChart({ data, year, height = 220 }: {
  data: ReturnType<typeof useHolderBuyPoints>
  year?: string
  height?: number
}) {
  const { byDate, nav } = data
  const yearPrefix = year && year + '-'
  const dates = yearPrefix ? data.dates.filter(date => date.startsWith(yearPrefix)) : data.dates
  const unavailable = dates.filter(date => !nav.has(date)).length
  const points = useMemo<ChartPoint[]>(() => [...nav]
    .filter(([time]) => !yearPrefix || time.startsWith(yearPrefix))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, value]) => ({
      time, value,
      markers: byDate.has(time) ? [{
        key: time, position: 'point', color: 'var(--positive)',
        description: '集中买入 · ' + byDate.get(time)?.join('、'),
      }] : [],
    })), [nav, byDate, yearPrefix])
  const series = useMemo(() => [{
    key: 'fund', kind: 'area' as const, label: '单位净值', color: 'var(--primary)', values: points.map(p => p.value),
  }], [points])
  if (!dates.length) return <DataPlaceholder size="compact" title={year ? '本组今年暂无集中买点' : '本组暂无集中买点'}/>
  if (!points.length) return <DataPlaceholder size="compact" title="本组暂无单位净值曲线"/>
  return <><TimeSeriesChart label="单位净值与持有人集中买入点" points={points} series={series}
    height={height} formatValue={formatNav} formatAxisValue={formatAxisNav}/>
    {unavailable > 0 && <p className="mt-2 text-xs text-muted-foreground">{unavailable} 个买点缺少当日单位净值</p>}
  </>
}
