import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type SectionItem = { id: string; label: string }

/**
 * 页内章节导航：长页面（基金详情）靠它一眼看清有哪几块，
 * 滚动时高亮当前所在章节。只做锚点跳转，不改变任何数据口径。
 */
export function SectionNav({ items, side = false, actions, label = '章节导航' }: { items: SectionItem[]; side?: boolean; actions?: ReactNode; label?: string }) {
  const nav = useRef<HTMLElement>(null)
  const [active, setActive] = useState(items[0]?.id ?? '')

  useEffect(() => {
    const elements = items
      .map(item => document.getElementById(item.id))
      .filter((node): node is HTMLElement => node !== null)
    if (elements.length === 0) return
    const scroller = nav.current?.closest('main')
    if (!scroller) return
    function update() {
      if (!scroller) return
      const inset = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0
      const line = scroller.getBoundingClientRect().top + inset + 2
      const last = elements[elements.length - 1]
      const atEnd = scroller.scrollTop > 0 && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 2
      const current = atEnd ? last : elements.findLast(element => element.getBoundingClientRect().top <= line)
      setActive((current ?? elements[0]).id)
    }
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    for (const element of elements) resize.observe(element)
    return () => {
      scroller.removeEventListener('scroll', update)
      resize.disconnect()
    }
  }, [items])

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={cn(
        side
          ? 'lg:sticky lg:top-[calc(var(--app-bar)+1rem)] lg:z-0 lg:self-start lg:rounded-lg lg:border lg:border-border lg:bg-card'
          : 'sticky-section-container sticky-section-surface flex items-center justify-between gap-3',
      )}
    >
      <ul
        className={cn(
          side
            ? 'flex flex-nowrap scroll-fade-x items-center gap-4 border-b border-border bg-card px-3 py-1 lg:grid lg:gap-1 lg:overflow-visible lg:border-b-0 lg:p-2 [mask:none]'
            : 'flex min-w-0 flex-nowrap scroll-fade-x items-center gap-5 px-4',
        )}
      >
        {items.map(item => (
          <li key={item.id} className="shrink-0">
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? 'location' : undefined}
              onClick={event => {
                event.preventDefault()
                setActive(item.id)
                const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
                document.getElementById(item.id)?.scrollIntoView({ behavior, block: 'start' })
              }}
              className={cn(
                side
                  ? 'inline-flex min-h-8 items-center text-xs transition-colors lg:flex lg:w-full lg:rounded-md lg:px-3 lg:py-2'
                  : 'panel-inline-tab text-xs',
                side && (active === item.id ? 'font-semibold text-primary lg:bg-primary/10' : 'text-foreground/72 hover:text-foreground lg:hover:bg-muted'),
              )}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
      {actions}
    </nav>
  )
}
