import { useEffect, useRef, type RefObject } from 'react'

export function useScrollEnd(enabled: boolean, load: () => void, scrollRoot?: RefObject<HTMLElement | null>) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = end.current
    if (!enabled || !target) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) load()
    }, { root: scrollRoot?.current ?? null, rootMargin: scrollRoot ? '0px' : '0px 0px 160px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [enabled, load, scrollRoot])
  return end
}
