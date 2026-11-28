import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function PlazaRail({ label, children, controls, resetKey, inline = false }: {
  label: string
  children: ReactNode
  controls?: ReactNode
  inline?: boolean
  resetKey?: string
}) {
  const track = useRef<HTMLElement>(null)
  const [ends, setEnds] = useState({ start: true, end: false })
  useEffect(() => {
    const el = track.current
    if (!el) return
    function measure() {
      if (!el) return
      const start = el.scrollLeft < 2
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
      setEnds(old => old.start === start && old.end === end ? old : { start, end })
    }
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    const items = new MutationObserver(measure)
    items.observe(el, { childList: true })
    el.addEventListener('scroll', measure, { passive: true })
    measure()
    return () => { resize.disconnect(); items.disconnect(); el.removeEventListener('scroll', measure) }
  }, [])
  useEffect(() => { track.current?.scrollTo({ left: 0, behavior: 'instant' }) }, [resetKey])
  function slide(direction: number) {
    const el = track.current
    if (el) el.scrollBy({ left: direction * el.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  const arrow = 'inline-flex size-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-primary disabled:opacity-30'
  const arrows = <>
    <button type="button" className={arrow} disabled={ends.start} aria-label={'向左浏览' + label} onClick={() => slide(-1)}><ChevronLeft size={15}/></button>
    <button type="button" className={arrow} disabled={ends.end} aria-label={'向右浏览' + label} onClick={() => slide(1)}><ChevronRight size={15}/></button>
  </>
  return <section className={inline ? 'flex min-w-0 items-center gap-2' : 'min-w-0 space-y-2'}>
    {inline ? controls : <header className="flex flex-wrap items-center gap-2">
      <h2 className="panel-title-art mr-auto">{label}</h2>{controls}{arrows}
    </header>}
    <section ref={track} role="region" aria-label={label + '横向列表'} tabIndex={0}
      className="flex min-w-0 flex-1 snap-x snap-mandatory gap-1.5 overflow-x-auto overscroll-x-contain rounded-lg py-1 focus-visible:outline-ring [scrollbar-width:none]">
      {children}
    </section>
    {inline && <nav aria-label={label + '翻页'} className="hidden shrink-0 gap-1 sm:flex">{arrows}</nav>}
  </section>
}
