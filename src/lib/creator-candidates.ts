import { useSyncExternalStore } from 'react'
import { session } from '@/lib/session'

export type CreatorCandidate = {
  id: string
  name: string
  avatarUrl?: string | null
  styleTags?: string | null
  platformId?: string
  platformName?: string
  fundCode?: string
  fundName?: string
  /** 近期同类原帖数 / 阅读中位数 / 披露样本数快照，供商务发给客户确认时一起附带 */
  postCount?: number
  medianReads?: number | null
  readSamples?: number
  /** 商务填写的选人理由 */
  reason: string
}

const KEY_PREFIX = 'lktc.institution.creator-candidates'
const listeners = new Set<() => void>()
const EMPTY: CreatorCandidate[] = []
let cachedKey = ''
let cachedRaw: string | null = null
let cachedList: CreatorCandidate[] = EMPTY

function currentKey() {
  const account = session.get()?.account
  const customer = account?.customerId || 'anon'
  const actor = account?.id || 'guest'
  return `${KEY_PREFIX}:${customer}:${actor}`
}

function read(): CreatorCandidate[] {
  const key = currentKey()
  try {
    const raw = localStorage.getItem(key)
    if (key === cachedKey && raw === cachedRaw) return cachedList
    cachedKey = key
    cachedRaw = raw
    if (!raw) {
      cachedList = EMPTY
      return cachedList
    }
    const parsed = JSON.parse(raw)
    cachedList = Array.isArray(parsed) ? parsed.filter((x): x is CreatorCandidate => !!x && typeof x.id === 'string') : EMPTY
    return cachedList
  } catch {
    return EMPTY
  }
}

function write(next: CreatorCandidate[]) {
  const key = currentKey()
  try {
    const raw = JSON.stringify(next)
    localStorage.setItem(key, raw)
    cachedKey = key
    cachedRaw = raw
    cachedList = next
  } catch {
    // ignore storage quota errors
  }
  for (const fn of listeners) fn()
}

export const creatorCandidates = {
  subscribe(fn: () => void) {
    listeners.add(fn)
    const unsubSession = session.subscribe(fn)
    const onStorage = (e: StorageEvent) => {
      if (e.key === currentKey()) fn()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(fn)
      unsubSession()
      window.removeEventListener('storage', onStorage)
    }
  },
  get: read,
  toggle(seed: Omit<CreatorCandidate, 'reason'>) {
    const items = read()
    if (items.some(item => item.id === seed.id)) {
      this.remove(seed.id)
    } else {
      write([...items, { ...seed, reason: '' }])
    }
  },
  setReason(id: string, reason: string) {
    write(read().map(item => item.id === id ? { ...item, reason } : item))
  },
  remove(id: string) {
    write(read().filter(item => item.id !== id))
  },

}

export function useCreatorCandidates() {
  return useSyncExternalStore(creatorCandidates.subscribe, creatorCandidates.get, () => EMPTY)
}

export function formatCandidateBrief(items: CreatorCandidate[]) {
  return items.map(item => {
    const scope = [item.platformName, item.fundCode].filter(Boolean).join(' · ')
    const sample = item.medianReads != null
      ? `阅读中位数 ${item.medianReads}（${item.readSamples ?? 0}/${item.postCount ?? 0} 篇披露）`
      : undefined
    return [item.name, scope, sample, item.reason?.trim()].filter(Boolean).join(' · ')
  }).join('\n')
}
