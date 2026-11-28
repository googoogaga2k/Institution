import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { PlazaRail } from '@/components/plaza-rail'

const pill = 'inline-flex min-h-8 min-w-fit shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground/72 transition-colors hover:bg-muted hover:text-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary'
const normalize = (value: string) => value.normalize('NFKC').replace(/\s/g, '').toLowerCase()

export function FundCompanySelector({ companies, ownName, ownOnly, selected, onChange }: {
  companies: string[]
  ownName?: string
  ownOnly: boolean
  selected: string[]
  onChange: (names: string[], own: boolean) => void
}) {
  const [text, setText] = useState('')
  const query = normalize(text.trim())
  const matches = [...new Set([...(ownName ? [ownName] : []), ...selected, ...companies])]
    .filter(name => normalize(name + (name === ownName ? '本公司' : '')).includes(query))
  function toggle(name: string) {
    const next = selected.includes(name) ? selected.filter(value => value !== name) : [...selected, name]
    onChange(next, next.length === 1 && next[0] === ownName)
  }
  return <PlazaRail inline label="基金公司" resetKey={query} controls={<>
    <span className="mr-1 shrink-0 text-sm font-semibold">公司</span>
    <label className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-background px-2.5 text-muted-foreground focus-within:border-primary">
      <Search size={14} aria-hidden/><input type="search" aria-label="搜索基金公司" placeholder="搜公司" value={text}
        onChange={event => setText(event.currentTarget.value)} className="w-14 bg-transparent text-xs text-foreground outline-none md:w-20"/>
    </label>
  </>}>
    <button type="button" aria-pressed={!ownOnly && !selected.length} onClick={() => { onChange([], false); setText('') }} className={pill}>全市场</button>
    {!ownName && !query && <button type="button" aria-pressed={ownOnly} onClick={() => onChange([], !ownOnly)} className={pill}>当前机构</button>}
    {matches.map(name => <button type="button" key={name} aria-pressed={selected.includes(name)} className={pill}
      onClick={() => toggle(name)} title={name}>
      <FundCompanyIdentity name={name}/>
      {selected.includes(name) && <Check size={13} aria-hidden/>}
    </button>)}
    {query && !matches.length && <DataPlaceholder size="inline" title="没有匹配的公司"/>}
  </PlazaRail>
}
