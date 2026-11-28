import { LayoutGrid } from 'lucide-react'
import { PlatformIcon } from '@/components/platform-icon'

export const plazaFilterPill = 'inline-flex min-h-8 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1 text-xs font-medium text-foreground/72 transition-colors hover:bg-muted hover:text-foreground aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary'

export function PlazaPlatformFilter({ platforms, value, onChange }: {
  platforms: readonly { id: string; name: string }[]; value?: string; onChange: (ids?: string) => void
}) {
  const selected = value?.split(',') ?? []
  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter(p => p !== id) : [...selected, id]
    onChange(next.join(',') || undefined)
  }
  return <fieldset aria-label="平台选择" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 max-sm:flex-nowrap max-sm:scroll-fade-x max-sm:pb-1 sm:flex-wrap">
    <span aria-hidden className="mr-1 shrink-0 text-xs font-semibold text-foreground/72 sm:mr-2">平台</span>
    <button type="button" aria-pressed={!selected.length} onClick={() => onChange(undefined)} className={plazaFilterPill + ' shrink-0'}><LayoutGrid size={14} aria-hidden/>全部平台</button>
    {platforms.map(platform => <button key={platform.id} type="button" title={platform.name} aria-pressed={selected.includes(platform.id)}
      onClick={() => toggle(platform.id)} className={plazaFilterPill + ' shrink-0'}><PlatformIcon name={platform.name}/><span className="max-w-24 truncate">{platform.name}</span></button>)}
  </fieldset>
}
