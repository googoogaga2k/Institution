import { PersonAvatar } from '@/components/person-avatar'
import { PriceChange } from '@/components/price-change'
import { numeric } from '@/lib/fund-operations'
import { sourceText, type FundResearch } from '@/lib/fund-research'
import type { DossierCharts } from '@/lib/product-api'

export function fundManagers(research?: FundResearch, profile?: DossierCharts['profile']) {
  const published = research?.platform.managerProfiles ?? []
  const archive = research?.facts.managers ?? []
  const names = [...new Set([...published.map(row => row?.name), ...archive.map(row => row.name),
    ...(profile?.managers?.split(/[、,，;；]/) ?? [])].map(name => name?.trim()).filter((name): name is string => !!name))]
  return names.map(name => {
    const current = published.find(row => row?.name === name)
    const recorded = archive.find(row => row.name === name)
    const practice = sourceText(current?.practiceDesc || recorded?.practice_desc)
    const rate = practice.match(/年均(?:回报|收益)(?:率)?\s*[：:]?\s*([+\-−－]?\d+(?:\.\d+)?)\s*[%％]/)?.[1]
    const term = numeric(current?.earnings ?? recorded?.earnings)
    return { name, picture: current?.picture, brief: sourceText(current?.fopBriefDesc || recorded?.brief),
      years: current?.workYearDesc || recorded?.work_year_desc, tenure: current?.officeYearDesc || recorded?.office_year_desc,
      dates: current?.officeDateDesc || recorded?.office_date_desc, annual: numeric(rate?.replace(/[−－]/g, '-')), term: term == null ? null : term * 100 }
  })
}
export type FundManager = ReturnType<typeof fundManagers>[number]

export function ManagerDetails({ managers }: { managers: FundManager[] }) {
  if (!managers.length) return <p className="py-3 text-sm text-(--ink-secondary)">基金经理未披露</p>
  return <ul className="divide-y divide-border">{managers.map(m => <li key={m.name} className="grid min-w-0 gap-4 py-4 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <header className="flex min-w-0 items-center gap-3">
      <aside className="shrink-0 [&>img]:size-16 [&>img]:rounded-xl [&>img]:object-contain [&>span]:size-16"><PersonAvatar key={m.picture || m.name} name={m.name} src={m.picture}/></aside>
      <hgroup className="min-w-0"><h3 className="text-xl font-semibold">{m.name}</h3>{m.brief && <p className="mt-1 text-sm leading-relaxed text-(--ink-secondary)">{m.brief}</p>}</hgroup>
    </header>
    <dl className="grid grid-cols-2 gap-3 border-l-2 border-primary/25 pl-4">
      <section><dt className="text-xs text-(--ink-secondary)">年均回报</dt><dd className="figure my-1 text-xl font-semibold"><PriceChange value={m.annual}/></dd>
        {m.years && <dd className="text-xs text-(--ink-secondary)">从业 {m.years}</dd>}</section>
      <section><dt className="text-xs text-(--ink-secondary)">任期回报</dt><dd className="figure my-1 text-xl font-semibold"><PriceChange value={m.term}/></dd>
        {m.tenure && <dd className="text-xs text-(--ink-secondary)">本基金任期 {m.tenure}</dd>}</section>
    </dl>
    {m.dates && <p className="text-xs text-(--ink-secondary) md:col-span-2">任职日期 {m.dates}</p>}
  </li>)}</ul>
}
