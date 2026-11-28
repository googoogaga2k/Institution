import { ArrowDown, ArrowLeftRight, CalendarDays } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Sparkline } from '@/components/charts'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { PersonAvatar } from '@/components/person-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Operation } from '@/lib/creator-api'
import { CREATOR_OPERATION_LABELS } from '@/lib/creator-labels'
import { useCreatorPortraits } from '@/lib/creator-portraits'
import { num } from '@/lib/format'

type DisplayOperation = Operation & { creatorId?: string; creatorName?: string | null }

const operationNames: Record<string, string> = CREATOR_OPERATION_LABELS
const dayMs = 86_400_000
const daysPerPage = 3

function monthTrends(rows: DisplayOperation[], through?: string | null) {
  const trends = new Map<string, number[]>()
  if (!through) return trends
  const lastDay = Date.parse(through)
  for (const row of rows) {
    const slot = row.date ? 29 - (lastDay - Date.parse(row.date)) / dayMs : NaN
    if (!Number.isInteger(slot) || slot < 0 || slot > 29) continue
    const keys = new Set([row.fundCode || row.fundName])
    if (row.type === 'convert') keys.add(row.targetFundCode || row.targetFundName)
    for (const key of keys) {
      if (!key) continue
      const counts = trends.get(key) ?? Array<number>(30).fill(0)
      counts[slot]++
      trends.set(key, counts)
    }
  }
  return trends
}

function Fund({ code, name }: { code: string | null; name: string | null }) {
  return code ? (
    <DetailLink to="/fund/$code" params={{ code }} className="font-medium hover:underline">
      {name || code}
    </DetailLink>
  ) : (
    <span>{name || '基金未披露'}</span>
  )
}

function Conversion({ row, pending }: { row: DisplayOperation; pending: boolean }) {
  return (
    <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 text-sm">
      <dt className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">转出基金</dt>
      <dd className="min-w-0 break-words">
        <Fund code={row.fundCode} name={row.fundName} />
        <p className="tabular flex flex-wrap gap-x-3 text-xs leading-5 text-muted-foreground">
          {row.shares != null && <span>转出份额 {num(Number(row.shares))} 份</span>}
          {row.amount != null && <span>转出金额 {num(Number(row.amount))} 元</span>}
        </p>
      </dd>
      <dt className="col-start-1 row-start-2 justify-self-center text-primary" aria-hidden="true">
        <ArrowDown className="size-4" />
      </dt>
      <dd aria-hidden="true" />
      <dt className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">转入基金</dt>
      <dd className="min-w-0 break-words">
        <Fund code={row.targetFundCode} name={row.targetFundName} />
        {row.targetAmount != null && (
          <p className="tabular text-xs leading-5 text-muted-foreground">
            {pending ? '待确认转入金额' : '转入金额'} <strong className="font-semibold text-foreground">{num(Number(row.targetAmount))} 元</strong>
          </p>
        )}
      </dd>
    </dl>
  )
}

function OperationCard({ row, trend, avatar }: { row: DisplayOperation; trend?: number[]; avatar?: string }) {
  const source = row.rawType?.trim()
  const raw = source && (operationNames[source.toLowerCase()] ?? source)
  const cancelled = raw?.includes('撤')
  const pending = !cancelled && (row.pending || /待确认|确认中|转换中/.test(raw ?? ''))
  const conversion = row.type === 'convert'
  const name = operationNames[row.type ?? ''] || '基金操作'
  const label = conversion && pending ? '转换确认中' : raw || name
  const amountLabel = cancelled ? '撤销金额' : name + '金额'
  const trendLabel = '近 30 天' + (conversion ? '转出基金' : '该基金') + '每日已采集操作笔数'
  const creator = row.creatorId && (
    <DetailLink to="/creators/$creatorId" params={{ creatorId: row.creatorId }} className="inline-flex items-center gap-2 text-sm font-semibold hover:underline">
      <PersonAvatar name={row.creatorName || row.creatorId} src={avatar} />
      {row.creatorName || row.creatorId}
    </DetailLink>
  )
  const sparkline = trend && (
    <figure className="w-16 shrink-0 sm:w-20" title={trendLabel}>
      <Sparkline data={trend} label={trendLabel} variant="area" height={24} />
    </figure>
  )
  if (conversion) {
    return (
      <li className="my-2 rounded-xl border border-border bg-card px-3 py-3 shadow-2xs">
        <header className="mb-3 flex items-center gap-2 border-b border-border pb-2">
          <ArrowLeftRight aria-hidden className="size-4 text-primary" />
          <strong className="flex-1 text-sm">基金转换</strong>
          {creator}
          <Badge size="sm" label={label} color={cancelled ? 'gray' : pending ? 'amber' : 'blue'} />
          {sparkline}
        </header>
        <Conversion row={row} pending={Boolean(pending)} />
      </li>
    )
  }
  return (
    <li className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            size="sm"
            label={label}
            color={cancelled ? 'gray' : pending ? 'amber' : row.type === 'buy' ? 'red' : row.type === 'sell' ? 'green' : 'blue'}
          />
          {pending && !/待确认|确认中/.test(label) && <span className="text-xs text-ink-tertiary">待确认</span>}
          {creator}
          <p className="min-w-0 break-words text-sm">
            <Fund code={row.fundCode} name={row.fundName} />
          </p>
        </div>
        <div className="tabular flex flex-wrap gap-3 text-xs text-muted-foreground">
          {row.amount != null && (
            <span>
              {amountLabel} <strong className="font-semibold text-foreground">{num(Number(row.amount))} 元</strong>
            </span>
          )}
          {row.shares != null && (
            <span>
              {row.type === 'sell' ? '卖出份额' : '操作份额'} {num(Number(row.shares))} 份
            </span>
          )}
        </div>
      </div>
      {sparkline}
    </li>
  )
}

const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'short', timeZone: 'UTC' })

function monthLabel(month: string) {
  if (!month) return '月份未知'
  const [year, number] = month.split('-')
  return year + '年' + Number(number) + '月'
}

export function CreatorOperationList({ rows, through }: { rows: DisplayOperation[]; through?: string | null }) {
  const [selected, setSelected] = useState<string>()
  const [dayLimit, setDayLimit] = useState(daysPerPage)
  const months = useMemo(() => {
    const groups = new Map<string, Map<string, DisplayOperation[]>>()
    for (const row of rows) {
      const date = row.date || ''
      const month = date.slice(0, 7)
      const days = groups.get(month) ?? new Map<string, DisplayOperation[]>()
      const entries = days.get(date) ?? []
      entries.push(row)
      days.set(date, entries)
      groups.set(month, days)
    }
    return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([month, days]) => ({
      month,
      days: [...days].sort(([a], [b]) => b.localeCompare(a)),
    }))
  }, [rows])
  const active = months.find(group => group.month === selected) ?? months[0]
  const trends = useMemo(() => monthTrends(rows, through), [rows, through])
  const days = active?.days.slice(0, dayLimit) ?? []
  const portraits = useCreatorPortraits(days.flatMap(([, entries]) => entries.flatMap(row => (row.creatorId ? [row.creatorId] : []))))
  if (!active) return null
  return (
    <section aria-label="按月和交易日分组的操作记录">
      <nav aria-label="操作月份" className="mt-3 flex flex-wrap items-center gap-2 border-y border-border py-3">
        <CalendarDays className="mr-1 size-4 text-muted-foreground" aria-hidden />
        {months.map(({ month }) => (
          <button
            type="button"
            key={month}
            aria-pressed={active.month === month}
            onClick={() => {
              setSelected(month)
              setDayLimit(daysPerPage)
            }}
            className="cursor-pointer rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-semibold text-muted-foreground shadow-2xs transition-colors hover:bg-muted focus-visible:outline-primary aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
          >
            {monthLabel(month)}
          </button>
        ))}
      </nav>
      {days.map(([date, entries]) => (
        <section key={date} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 pt-4">
          <header className="w-12 self-start text-center">
            <h3 className="rounded-lg border border-border bg-card py-1.5 text-foreground shadow-2xs">
              {date ? (
                <time dateTime={date} aria-label={date} className="flex flex-col items-center">
                  <strong className="tabular text-xl leading-tight">{date.slice(-2)}</strong>
                  <small className="text-xs font-normal text-muted-foreground">{weekday.format(new Date(date))}</small>
                </time>
              ) : (
                '未知'
              )}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">{entries.length} 条</p>
          </header>
          <ol className="min-w-0 border-s border-border ps-3">
            {entries.map(row => (
              <OperationCard
                key={row.id}
                row={row}
                avatar={row.creatorId ? portraits[row.creatorId] : undefined}
                trend={trends.get(row.fundCode || row.fundName || '')}
              />
            ))}
          </ol>
        </section>
      ))}
      {active.days.length > dayLimit && (
        <footer className="pt-3 text-center">
          <Button label="查看本月更早的交易日" variant="secondary" size="sm" onClick={() => setDayLimit(count => count + daysPerPage)} />
        </footer>
      )}
    </section>
  )
}
