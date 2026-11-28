import { ArrowRight } from 'lucide-react'

export const plazaPanel = 'min-w-0 rounded-lg border border-border bg-card transition-colors hover:border-foreground/20'
export const plazaHeading = 'panel-title-art flex items-center gap-2'
export const plazaIcon = 'inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-foreground/72'

export function PlazaBanner({ title, description, illustration, action, onAction }: {
  title: string
  description: string
  illustration: string
  action: string
  onAction: () => void
}) {
  return (
    <article className="relative isolate flex min-h-48 flex-col items-start justify-between overflow-hidden rounded-lg border border-border bg-card p-5 lg:col-span-5 lg:min-h-56 xl:p-6">
      <img src={illustration} alt="" className="pointer-events-none absolute right-1 top-1/2 -z-10 w-32 -translate-y-1/2 opacity-30 sm:right-4 sm:w-44 xl:w-48"/>
      <header>
        <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 max-w-52 text-xs leading-relaxed text-foreground/72 sm:max-w-64">{description}</p>
      </header>
      <button type="button" onClick={onAction} className="inline-flex min-h-9 w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {action}<ArrowRight size={15} aria-hidden/>
      </button>
    </article>
  )
}
