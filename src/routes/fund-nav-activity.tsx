import { WalletCards } from 'lucide-react'
import { CreatorIdentity } from '@/components/creator-identity'
import { InfoTip } from '@/components/ui/tooltip'
import { creatorAttributeLabel, creatorStylesLabel } from '@/lib/creator-labels'
import type { FundHolder } from '@/lib/creator-api'
import { EMPTY, num } from '@/lib/format'
import { numeric } from '@/lib/fund-operations'
import { FundPanelHeading, panelClass } from './fund-investment-panels'

export function FundCreatorSummary({ code, holders, ready }: { code: string; holders: FundHolder[]; ready: boolean }) {
  const ranked = holders.toSorted((a, b) => (numeric(b.amount) ?? -Infinity) - (numeric(a.amount) ?? -Infinity))
  const disclosed = ranked.filter(holder => numeric(holder.amount) != null)
  const totalCents = disclosed.reduce((total, holder) => total + Math.round(Number(holder.amount) * 100), 0)
  const rated = ranked.filter(holder => ['top', 'quality'].includes(holder.assessment?.rating ?? ''))
  const focus = (rated.length ? rated : disclosed).slice(0, 3)
  const dates = [...new Set(ranked.map(holder => holder.date).filter(Boolean))].sort()
  const snapshot = dates.length > 1 ? dates[0] + ' 至 ' + dates.at(-1) : dates[0]

  return <article id="fund-performance" className={panelClass + ' scroll-mt-20'}>
    <FundPanelHeading title="达人持仓概览" icon={<WalletCards size={18}/>}
      action={snapshot && <small className="text-ink-secondary">持仓快照 {snapshot}</small>}/>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <dl className="grid min-w-0 grid-cols-2 divide-x divide-border rounded-lg bg-muted/60 py-2.5">
        <div className="min-w-0 px-3 sm:px-4">
          <dt className="text-xs font-medium text-ink-secondary">持仓达人</dt>
          <dd className="figure mt-1 text-xl font-semibold">{ready ? num(ranked.length, 0) : EMPTY}
            {ready && <small className="ml-1 text-xs font-normal text-ink-secondary">位</small>}</dd>
        </div>
        <div className="min-w-0 px-3 sm:px-4">
          <dt className="flex flex-wrap items-center gap-1 text-xs font-medium text-ink-secondary">
            已披露持仓合计
            <InfoTip label="持仓合计口径" content="金额取当前份额各达人最近可见的持仓快照。"/>
          </dt>
          <dd className="figure mt-1 text-xl font-semibold">{disclosed.length ? '¥' + num(totalCents / 100) : EMPTY}</dd>
          {disclosed.length > 0 && disclosed.length < ranked.length &&
            <dd className="mt-0.5 text-xs text-ink-secondary">{disclosed.length} / {ranked.length} 位披露金额</dd>}
        </div>
      </dl>
      {focus.length > 0 && <section aria-label="重点达人" className="min-w-0 rounded-lg border border-border px-3 py-2.5">
        <h3 className="mb-2 text-xs font-semibold">重点达人</h3>
        <ul className="grid gap-x-3 gap-y-2 sm:grid-cols-3">{focus.map(holder => {
          const style = [creatorAttributeLabel(holder.accountAttr), creatorStylesLabel(holder.styleTags)]
            .filter(value => value && value !== EMPTY).join(' · ')
          return <li key={holder.id} className="min-w-0">
            <CreatorIdentity id={holder.id} name={holder.name} avatar={holder.avatarUrl} fund={code} subtitle={style || undefined}/>
          </li>
        })}</ul>
      </section>}
    </div>
  </article>
}
