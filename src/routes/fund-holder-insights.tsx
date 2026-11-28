import { useState } from 'react'
import { ChartColumn, Users } from 'lucide-react'
import { AnalyticalChart } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { numeric } from '@/lib/fund-operations'
import { EMPTY, num } from '@/lib/format'
import type { DossierCharts } from '@/lib/product-api'
import { FundPanelHeading, panelClass } from './fund-investment-panels'
import { choiceClass } from './fund-task-dialog'

import { weightedBehavior } from '@/lib/holder-behavior'
import { useHolderBuyPoints } from './fund-holder-buy-chart'

const percent = (v: number) => num(v) + '%'
const amount = (v: number) => num(v) + ' 亿元'
export function FundBehaviorPanel({ charts }: { charts?: DossierCharts }) {
  const [negative, setNegative] = useState(false),
    [bucket, setBucket] = useState('')
  const { groups, selected, byDate, dates, nav, published } = useHolderBuyPoints(charts, negative, bucket)
  const hold = weightedBehavior(selected, 'holdDays'),
    freq = weightedBehavior(selected, 'tradeFreq')
  return (
    <article className={panelClass}>
      <FundPanelHeading
        icon={<Users size={19} />}
        title="持有人行为"
        action={<small className="text-muted-foreground">蚂蚁财富 {charts?.holderBuckets[0]?.date}</small>}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1">
          {[false, true].map((negativeGroup) => (
            <button
              key={String(negativeGroup)}
              className={choiceClass}
              aria-pressed={negative === negativeGroup}
              onClick={() => {
                setNegative(negativeGroup)
                setBucket('')
              }}
            >
              {negativeGroup ? '负' : '正'}收益用户
            </button>
          ))}
        </div>
        {groups.length > 1 && (
          <select
            aria-label="持有人收益区间"
            className={choiceClass}
            value={bucket}
            onChange={(e) => setBucket(e.target.value)}
          >
            <option value="">全部收益区间</option>
            {groups.map((r) => (
              <option value={r.index} key={r.index}>
                {r.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {selected.length ? (
        <>
          <dl className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">平均持有时长</dt>
            <dd>{hold == null ? EMPTY : num(hold, 0) + ' 天'}</dd>
            <dt className="text-muted-foreground">年交易次数</dt>
            <dd>{freq == null ? EMPTY : num(freq) + ' 次'}</dd>
          </dl>
          {dates.length > 0 && (
            <details className="mt-3 border-t border-border pt-3 text-xs">
              <summary className="cursor-pointer font-semibold text-primary">
                查看 {dates.length} 个买入日期与数值
              </summary>
              <div className="mt-2 max-h-52 overflow-y-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      <th>买入日期</th>
                      <th>收益分组</th>
                      <th>当日单位净值</th>
                      <th>当日披露累计收益</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dates.map((d) => (
                      <tr key={d} className="border-t border-border/60">
                        <td className="py-1.5">{d}</td>
                        <td>{byDate.get(d)?.join('、')}</td>
                        <td>{nav.has(d) ? num(nav.get(d), 4) + ' 元' : EMPTY}</td>
                        <td>{published.has(d) ? percent(published.get(d)!) : EMPTY}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      ) : (
        <DataPlaceholder size="compact" title="暂无本组持有人行为披露" />
      )}
    </article>
  )
}
function quarter(date: string) {
  return Number(date.slice(0, 4)) * 4 + Math.floor((Number(date.slice(5, 7)) - 1) / 3)
}
export function FundStructurePanel({ charts }: { charts?: DossierCharts }) {
  const all = [
    ...new Map(
      (charts?.scaleQuarters ?? []).filter((r) => numeric(r.amountYuan) != null).map((r) => [r.date, r]),
    ).values(),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const rows = all.slice(-4),
    latest = rows.at(-1),
    prior = latest && all.find((r) => quarter(r.date) === quarter(latest.date) - 1)
  const yoy = latest && all.find((r) => quarter(r.date) === quarter(latest.date) - 4)
  const delta = (v: number) => (v >= 0 ? '增加' : '减少') + num(Math.abs(v) / 1e4) + ' 万元'
  const inv = charts?.investor,
    personal = numeric(inv?.personalPct),
    institution = numeric(inv?.institutionPct)
  const share = (v: unknown) => (v == null ? EMPTY : num(Number(v) / 1e8) + ' 亿份')
  const notes = (charts?.operatingMeta?.managerNotes ?? []).filter((s) => typeof s === 'string' && s.length)
  const tracking = charts?.operatingMeta?.tracking
  return (
    <article className={panelClass}>
      <FundPanelHeading
        icon={<ChartColumn size={19} />}
        title="基金规模与持有人结构"
        action={<small className="text-muted-foreground">{latest?.date}</small>}
      />
      {latest ? (
        <>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <b className="text-2xl">{amount(Number(latest.amountYuan) / 1e8)}</b>
            <span className="text-xs">
              {prior
                ? '较上季' + delta(Number(latest.amountYuan) - Number(prior.amountYuan))
                : latest.changeText}
            </span>
            {yoy && (
              <small className="text-muted-foreground">
                同比{delta(Number(latest.amountYuan) - Number(yoy.amountYuan))}
              </small>
            )}
          </div>
          {charts?.operatingMeta?.fourQuarterText && (
            <p className="mt-1 text-xs text-muted-foreground">{charts.operatingMeta.fourQuarterText}</p>
          )}
          <AnalyticalChart
            data={{
              kind: 'bar',
              items: rows.map((r) => ({
                name: r.date,
                value: Number(r.amountYuan) / 1e8,
                color: 'var(--primary)',
                detail: r.date + ' · ' + amount(Number(r.amountYuan) / 1e8),
              })),
            }}
            label="近四个披露季度的基金规模（亿元）"
            height={150}
          />
        </>
      ) : (
        <DataPlaceholder size="compact" title="暂无季度规模披露" />
      )}
      <section className="mt-4 border-t border-border pt-3">
        <header className="flex items-center justify-between text-xs">
          <b>持有人结构</b>
          <small className="text-muted-foreground">{inv?.holderDate}</small>
        </header>
        {personal != null && institution != null && personal >= 0 && institution >= 0 ? (
          <div className="mt-1 grid grid-cols-[minmax(6rem,1fr)_minmax(0,2fr)] items-center gap-3">
            <AnalyticalChart
              data={{
                kind: 'pie',
                items: [
                  { name: '个人持有', value: personal, color: 'var(--chart-1)' },
                  { name: '机构持有', value: institution, color: 'var(--chart-2)' },
                ],
                legend: 'external',
              }}
              height={124}
              label="个人与机构持有份额比例"
            />
            <div className="min-w-0">
              <dl className="grid min-w-0 grid-cols-2 gap-2">
                <div className="min-w-0 rounded-md bg-muted px-2.5 py-2">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><i className="size-2 shrink-0 rounded-sm bg-chart-1" aria-hidden/>个人持有</dt>
                  <dd className="figure mt-1 font-semibold">{percent(personal)}</dd>
                </div>
                <div className="min-w-0 rounded-md bg-muted px-2.5 py-2">
                  <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><i className="size-2 shrink-0 rounded-sm bg-chart-2" aria-hidden/>机构持有</dt>
                  <dd className="figure mt-1 font-semibold">{percent(institution)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">
                {inv?.sharesSummary ||
                  [
                    inv?.totalShares != null && '总份额 ' + share(inv.totalShares),
                    inv?.personalShares != null && '个人 ' + share(inv.personalShares),
                    inv?.institutionShares != null && '机构 ' + share(inv.institutionShares),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
              </p>
            </div>
          </div>
        ) : (
          <DataPlaceholder size="compact" title="暂无持有人结构披露" />
        )}
      </section>
      {(notes.length > 0 || numeric(tracking?.value) != null) && (
        <details className="mt-2 border-t border-border pt-2 text-xs">
          <summary className="cursor-pointer font-semibold text-primary">基金经理与跟踪表现</summary>
          {notes.map((s) => (
            <p key={s} className="my-2">
              {s}
            </p>
          ))}
          {tracking && numeric(tracking.value) != null && (
            <p className="my-2">
              跟踪误差 {percent(Number(tracking.value) * 100)}
              {tracking.sameIndexRankNum > 0 &&
                tracking.sameIndexRankCnt > 0 &&
                ' · 同指数排名 ' + tracking.sameIndexRankNum + ' / ' + tracking.sameIndexRankCnt}
            </p>
          )}
        </details>
      )}
    </article>
  )
}
