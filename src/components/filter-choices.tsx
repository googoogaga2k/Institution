import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { plazaFilterPill } from '@/components/plaza-platform-filter'

const compactPill = `${plazaFilterPill} shrink-0 px-3 py-1 text-xs sm:text-[13px]`

export function FilterChoices({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value?: string
  options: readonly { value: string; label: string }[]
  onChange: (value?: string) => void
}) {
  if (!options.length) return null
  const values = value?.split(',').filter(Boolean) ?? []

  function toggle(optionValue: string) {
    const next = values.includes(optionValue)
      ? values.filter(v => v !== optionValue)
      : [...values, optionValue]
    onChange(next.join(',') || undefined)
  }

  return (
    <fieldset aria-label={label} className="flex min-w-0 items-start gap-2.5 py-1.5 sm:items-center">
      <strong aria-hidden className="min-w-14 shrink-0 py-1 text-sm font-semibold text-foreground">
        {label}
      </strong>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={!values.length} onClick={() => onChange()} className={compactPill}>
          全部
        </button>
        {options.map(option => {
          const checked = values.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={checked}
              onClick={() => toggle(option.value)}
              className={compactPill}
            >
              {checked && <Check size={13} aria-hidden className="shrink-0" />}
              <span>{option.label}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function PlazaFilters({
  label,
  children,
  controls,
  footer,
}: {
  label: string
  children: ReactNode
  controls: ReactNode
  footer?: ReactNode
}) {
  return (
    <section aria-label={label} className="shrink-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <section className="space-y-1 px-4 py-3 sm:px-5">
        {children}
        <div className="flex flex-wrap items-center gap-2 pt-2">{controls}</div>
      </section>
      {footer}
    </section>
  )
}
