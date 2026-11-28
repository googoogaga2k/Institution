import type { CreatorActivity, CreatorRow } from '@/lib/creator-api'
import { EMPTY, num } from '@/lib/format'

export function hasOwnBuy(row: CreatorRow) {
  return row.ownTrades.some(trade => trade.type === 'buy' || trade.type === 'plan')
}

export function compactCount(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return EMPTY
  return value >= 10000 ? num(value / 10000, 1) + '万' : num(value, 0)
}

export const CREATOR_CONTENT_SIGNALS = ['interactions', 'averageLikes'] as const
export type CreatorContentSignal = (typeof CREATOR_CONTENT_SIGNALS)[number]

export const creatorContentSignals = {
  interactions: {
    label: '采集互动 ≥ 1,000',
    matches: (activity?: CreatorActivity) => (activity?.interactions ?? 0) >= 1_000,
  },
  averageLikes: {
    label: '篇均点赞 ≥ 500',
    matches: (activity?: CreatorActivity) => Boolean(activity?.measuredLikes && activity.likes / activity.measuredLikes >= 500),
  },
}

export type ContentIndex = ReadonlyMap<string, CreatorActivity>

export function discoveryStats(rows: ReadonlyArray<Pick<CreatorRow, 'id'>>, content: ContentIndex) {
  const dayPosts = new Map<string, number>()
  let active = 0
  let posts = 0
  for (const row of rows) {
    const item = content.get(row.id)
    if (!item) continue
    active++
    posts += item.posts
    for (const [day, count] of Object.entries(item.byDay)) {
      dayPosts.set(day, (dayPosts.get(day) ?? 0) + count)
    }
  }
  const observed = [...dayPosts.keys()].sort()
  const days: string[] = []
  if (observed.length) {
    const first = Date.parse(observed[0])
    const last = Date.parse(observed[observed.length - 1])
    for (let date = Math.max(first, last - 89 * 86400000); date <= last; date += 86400000) {
      days.push(new Date(date).toISOString().slice(0, 10))
    }
  }
  return { active, posts, days, dailyPosts: days.map(day => dayPosts.get(day) ?? 0) }
}
