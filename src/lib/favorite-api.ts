/**
 * 机构端 PC · 收藏资源（RESTful）。
 *
 * GET /portal/pc/favorites → 200；POST → 201；DELETE /favorites/{kind}/{id} → 204。
 * 204 由 lib/api.ts 的 pcRequest 统一处理（无响应体，不按解析失败报错）。
 */
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'

const BASE = '/portal/pc'

export type FavoriteKind = 'fund' | 'creator' | 'company'
export type Favorite = { kind: FavoriteKind; id: string }
export type Favorites = { rows: Favorite[] }

function auth(signal?: AbortSignal) {
  return { token: session.get()?.token, signal }
}

export const favoriteApi = {
  list: (signal?: AbortSignal) => pcRequest<Favorites>('/favorites', { base: BASE, ...auth(signal) }),

  add: (kind: FavoriteKind, id: string, signal?: AbortSignal) =>
    pcRequest<Favorite>('/favorites', { base: BASE, method: 'POST', body: { kind, id }, ...auth(signal) }),

  remove: (kind: FavoriteKind, id: string, signal?: AbortSignal) =>
    pcRequest<void>(`/favorites/${kind}/${encodeURIComponent(id)}`, {
      base: BASE,
      method: 'DELETE',
      ...auth(signal),
    }),
}
