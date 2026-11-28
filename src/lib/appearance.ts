import { useSyncExternalStore } from 'react'

export type Appearance = 'system' | 'light' | 'dark'
const key = 'lktc.institution.appearance'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function readPreference(): Appearance {
  try {
    const value = localStorage.getItem(key)
    if (value === 'light' || value === 'dark') return value
  } catch { /* 浏览器禁用存储时仍可在当前标签切换。 */ }
  return 'system'
}

let preference = readPreference()
const resolvedMode = () => preference === 'system' ? (media.matches ? 'dark' : 'light') : preference

function sync() {
  document.documentElement.classList.toggle('dark', resolvedMode() === 'dark')
  listeners.forEach(listener => listener())
}

sync()
media.addEventListener('change', sync)
window.addEventListener('storage', event => {
  if (event.key !== key && event.key !== null) return
  preference = readPreference()
  sync()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useColorMode = () => useSyncExternalStore(subscribe, resolvedMode)
export const useAppearance = () => useSyncExternalStore(subscribe, () => preference)
export function setAppearance(next: Appearance) {
  preference = next
  try { localStorage.setItem(key, next) } catch { /* 当前标签仍保留选择。 */ }
  sync()
}
