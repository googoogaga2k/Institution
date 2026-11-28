import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useInView } from 'motion/react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { PlatformIcon } from '@/components/platform-icon'
import { productQueries } from '@/lib/product-api'
import { FundHolderBuyChart, useHolderBuyPoints } from './fund-holder-buy-chart'

const disclosureYear = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', timeZone: 'Asia/Shanghai' })

export function FundHolderBehaviorCard({ code, antInScope }: { code: string; antInScope: boolean }) {
  const section = useRef<HTMLElement>(null)
  const inView = useInView(section, { once: true, margin: '80px 0px' })
  const [negative, setNegative] = useState(false)
  const query = useQuery({ ...productQueries.holderBuyPoints(code), enabled: antInScope && inView })
  const charts = antInScope ? query.data : undefined
  const data = useHolderBuyPoints(charts, negative)
  const date = charts?.holderBuckets[0]?.date
  const year = disclosureYear.format(new Date())

  return <section ref={section} aria-label={code + ' 持有人行为'} className="min-h-60 min-w-0 border-t border-border/65 pt-3">
    <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-semibold">持有人行为</h4>
      {date && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <PlatformIcon name="蚂蚁财富"/>蚂蚁财富 <time dateTime={date}>{(date.startsWith(year + '-') ? date.slice(5) : date).replaceAll('-', '/')}</time>
      </span>}
    </header>
    {!antInScope ? <DataPlaceholder title="所选平台暂无持有人行为披露"/>
      : query.isError && !charts ? <PanelFeedback title="持有人行为加载失败" onRetry={() => void query.refetch()}/>
      : !charts ? <section role="status" aria-label="正在加载集中买入点" className="h-44 animate-pulse rounded-lg bg-muted/50"/>
      : !charts.behavior.length ? <DataPlaceholder title="暂无持有人行为披露"/>
      : <>
        <fieldset aria-label="持有人收益分组" className="mb-2 flex gap-1.5">
          {[false, true].map(group => <button key={String(group)} type="button" aria-pressed={negative === group}
            onClick={() => setNegative(group)}
            className="rounded-lg border border-border bg-card px-2 py-1 text-xs font-medium hover:border-primary/50 aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary">
            {group ? '负收益用户' : '正收益用户'}
          </button>)}
        </fieldset>
        <p className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>{year} 年单位净值</span><span className="inline-flex items-center gap-1"><i aria-hidden className="size-1.5 rounded-full bg-positive"/>集中买点</span>
        </p>
        <FundHolderBuyChart data={data} year={year} height={144}/>
      </>}
  </section>
}
