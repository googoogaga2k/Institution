import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { ValueBar } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { DataTablePanel } from '@/components/layout/data-page'
import { Button } from '@/components/ui/button'
import type { DossierCharts } from '@/lib/product-api'
import { cn } from '@/lib/utils'

export function FundProfile({ profile }: { profile: NonNullable<DossierCharts['profile']> }) {
  const fee = (value: string | number | null) => (value == null ? null : `${value}%`)
  const entries = [
    ['基金全称', profile.fullName],
    ['基金经理', profile.managers],
    ['成立日', profile.established],
    ['风险等级', profile.riskLevel],
    ['规模报告期', profile.sizeDate],
    ['年管理费率', fee(profile.managementFeePct)],
    ['年托管费率', fee(profile.custodyFeePct)],
    ['年销售服务费率', fee(profile.salesServiceFeePct)],
  ].filter(([, value]) => value != null && value.trim() !== '')
  if (!entries.length && !profile.benchmark && !profile.feeDescription) return null
  return (
    <section id="profile" className="scroll-mt-28 pt-5">
      <DataTablePanel title="基金资料">
        <ul className="grid gap-x-6 gap-y-3 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {entries.map(([label, value]) => (
            <li key={label}>
              <small className="text-muted-foreground">{label}</small>
              <p className="mt-1">{value}</p>
            </li>
          ))}
          {profile.benchmark && (
            <li className="sm:col-span-2 lg:col-span-4">
              <small className="text-muted-foreground">业绩比较基准</small>
              <p className="mt-1">{profile.benchmark}</p>
            </li>
          )}
          {profile.feeDescription && profile.managementFeePct == null && profile.custodyFeePct == null && (
            <li className="sm:col-span-2 lg:col-span-4">
              <small className="text-muted-foreground">费率说明</small>
              <p className="mt-1">{profile.feeDescription}</p>
            </li>
          )}
        </ul>
      </DataTablePanel>
    </section>
  )
}

const PERIOD_LABELS: Record<string, string> = {
  '1m': '近 1 月',
  '3m': '近 3 月',
  '6m': '近 6 月',
  '1y': '近 1 年',
  '2y': '近 2 年',
  '3y': '近 3 年',
  '5y': '近 5 年',
}

export function FundObservedRecords({ charts }: { charts: DossierCharts }) {
  const firstDate = charts.holderBuckets.find(row => row.date)?.date
  const buckets = charts.holderBuckets.filter(row => row.date === (firstDate ?? null) && Number(row.share) >= 0 && Number(row.share) <= 1)
  const { indicatorRanks, dividends, notices } = charts
  if (!buckets.length && !indicatorRanks.length && !dividends.length && !notices.length) return null
  return (
    <section id="disclosures" className="grid scroll-mt-28 gap-5 pb-10 lg:grid-cols-2" aria-label="披露与公告">
      {buckets.length > 0 && (
        <DataTablePanel title="持有人收益分布" meta={firstDate ? `统计 ${firstDate}` : undefined}>
          <ul className="space-y-2.5 p-4 text-xs tabular">
            {buckets.map(row => (
              <li key={row.label} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3">
                <small>{row.label}</small>
                <ValueBar label={`${row.label}持有人占比`} value={Number(row.share)} max={1} />
                <data value={String(row.share)}>
                  {(Number(row.share) * 100).toFixed(1)}%{row.count == null ? '' : ` · ${row.count.toLocaleString('zh-CN')} 人`}
                </data>
              </li>
            ))}
          </ul>
        </DataTablePanel>
      )}
      {indicatorRanks.length > 0 && (
        <DataTablePanel title="风险与运营指标排名">
          <ol className="max-h-64 divide-y divide-border overflow-y-auto px-4 text-xs">
            {indicatorRanks.map((row, index) => (
              <li key={`${row.title}-${row.period}-${index}`} className="flex justify-between gap-2 py-2">
                <p>
                  {row.title}{' '}
                  <small className="text-muted-foreground">
                    {PERIOD_LABELS[row.period] ?? row.period}
                    {row.date ? ` · ${row.date}` : ''}
                  </small>
                </p>
                <data value={row.rankNo} className="tabular shrink-0">
                  {row.rankNo.toLocaleString('zh-CN')} / {row.rankCount.toLocaleString('zh-CN')}
                </data>
              </li>
            ))}
          </ol>
        </DataTablePanel>
      )}
      {(dividends.length > 0 || notices.length > 0) && <FundEvents notices={notices} dividends={dividends} />}
    </section>
  )
}

type FundEvent = { id: string; date: string | null; title: string; label: string; url?: string | null }
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const iso = (date: Date) => date.toISOString().slice(0, 10)
const utc = (date: string) => new Date(`${date}T00:00:00Z`)

function eventDate(value: string | null) {
  const date = value?.slice(0, 10)
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const parsed = utc(date)
  return Number.isFinite(parsed.getTime()) && iso(parsed) === date ? date : null
}

function plusDays(date: string, days: number) {
  const value = utc(date)
  value.setUTCDate(value.getUTCDate() + days)
  return iso(value)
}

function monday(date: string) {
  return plusDays(date, -((utc(date).getUTCDay() + 6) % 7))
}

function FundEvents({ notices, dividends }: Pick<DossierCharts, 'notices' | 'dividends'>) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  const events: FundEvent[] = [
    ...notices.map((row, index) => ({
      id: `notice-${index}`,
      date: eventDate(row.date),
      title: row.title,
      label: row.category || '基金公告',
      url: row.url,
    })),
    ...dividends.flatMap((row, index) => {
      const title = `每 10 份 ${row.perTen} 元`
      const ex = eventDate(row.exDate)
      const pay = eventDate(row.date)
      return [
        ...(ex ? [{ id: `ex-${index}`, date: ex, title, label: '分红除息' }] : []),
        ...(pay ? [{ id: `pay-${index}`, date: pay, title, label: '分红发放' }] : []),
        ...(!ex && !pay ? [{ id: `dividend-${index}`, date: null, title, label: '基金分红' }] : []),
      ]
    }),
  ]
  const byDate = new Map<string, FundEvent[]>()
  for (const event of events) {
    const key = event.date ?? ''
    const day = byDate.get(key) ?? []
    day.push(event)
    byDate.set(key, day)
  }
  const weeks = [...new Set([...byDate.keys()].filter(Boolean).map(monday))].sort()
  const [selection, setSelection] = useState<{ week: string; day?: string }>()
  const week = selection?.week ?? weeks.find(value => value >= monday(today)) ?? weeks.at(-1) ?? monday(today)
  const previous = weeks.findLast(value => value < week)
  const next = weeks.find(value => value > week)
  const days = WEEKDAYS.map((label, index) => ({ label, date: plusDays(week, index) }))
  const visibleDays = selection?.day ? days.filter(day => day.date === selection.day) : days
  const activeDays = visibleDays.filter(day => byDate.has(day.date))

  const eventRows = (rows: FundEvent[]) => (
    <ul className="divide-y divide-border">
      {rows.map(event => (
        <li key={event.id} className="flex items-center gap-3 py-2 text-sm">
          <span className="w-24 shrink-0 truncate text-xs text-ink-secondary">{event.label}</span>
          {event.url && /^https?:\/\//i.test(event.url) ? (
            <a href={event.url} target="_blank" rel="noopener noreferrer" className="min-w-0 font-medium hover:text-primary hover:underline">
              {event.title}
            </a>
          ) : (
            <span className="min-w-0">{event.title}</span>
          )}
        </li>
      ))}
    </ul>
  )

  return (
    <section className="lg:col-span-2" aria-label="基金事件日历">
      <DataTablePanel
        title="公告与分红"
        meta={`${week} 至 ${plusDays(week, 6)}`}
        actions={
          <div className="flex items-center gap-1">
            <Button
              label="上一有记录周"
              isIconOnly
              icon={<ChevronLeft size={16} />}
              size="sm"
              variant="ghost"
              isDisabled={!previous}
              onClick={() => previous && setSelection({ week: previous })}
            />
            <Button label="本周" size="sm" variant="ghost" onClick={() => setSelection({ week: monday(today) })} />
            <Button
              label="下一有记录周"
              isIconOnly
              icon={<ChevronRight size={16} />}
              size="sm"
              variant="ghost"
              isDisabled={!next}
              onClick={() => next && setSelection({ week: next })}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3 p-4">
          {weeks.length > 0 && (
            <section aria-label="选择一周中的日期" className="grid grid-cols-2 gap-2 md:grid-cols-7">
              {days.map(day => {
                const count = byDate.get(day.date)?.length ?? 0
                const selected = selection?.day === day.date
                return (
                  <Button
                    key={day.date}
                    label={`${day.label} ${day.date.slice(5).replace('-', '/')}`}
                    aria-label={`${day.date} ${day.label}，${count} 条事件`}
                    aria-current={day.date === today ? 'date' : undefined}
                    aria-pressed={selected}
                    size="sm"
                    variant={selected ? 'secondary' : 'ghost'}
                    endContent={count > 0 ? <span className="tabular text-xs text-ink-secondary">{count}</span> : undefined}
                    className={cn('tabular w-full justify-between', day.date === today && 'font-semibold')}
                    onClick={() => setSelection({ week, day: selected ? undefined : day.date })}
                  />
                )
              })}
            </section>
          )}
          {activeDays.length > 0 ? (
            activeDays.map(day => (
              <section key={day.date} aria-label={`${day.date}事件`}>
                <div className="tabular flex items-center gap-2 border-b border-border bg-muted/45 px-2 py-1.5 text-xs font-medium">
                  <time dateTime={day.date}>{day.date}</time>
                  <span className="text-ink-secondary">{day.label}</span>
                </div>
                {eventRows(byDate.get(day.date) ?? [])}
              </section>
            ))
          ) : (
            <DataPlaceholder title={selection?.day ? '当日暂无公告和分红记录' : '该周暂无公告和分红记录'} />
          )}
          {byDate.has('') && (
            <section aria-label="日期未披露">
              <span className="text-xs text-ink-tertiary">日期未披露</span>
              {eventRows(byDate.get('') ?? [])}
            </section>
          )}
        </div>
      </DataTablePanel>
    </section>
  )
}
