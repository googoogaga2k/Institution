import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { favoriteApi, type Favorite, type FavoriteKind } from './favorite-api'
import { getQuerySession, getQuerySessionSignal } from './query-client'
import { session } from './session'

export type FavKind = FavoriteKind

export type FavItem = Favorite & {
  name: string
  sub?: string
  /** 最近收藏排序使用的本地时间。 */
  addedAt: string
}

type Display = Omit<FavItem, 'kind' | 'id'>

export const FAV_LABEL: Record<FavKind, string> = {
  fund: '基金',
  creator: '达人',
  company: '基金公司',
}

const empty: FavItem[] = []
const getServerSession = () => null
const itemKey = ({ kind, id }: Favorite) => `${kind}:${id}`
const metaKey = (accountId: string) => `lktc.institution.favorites-meta:${accountId}`

function readMeta(accountId: string) {
  try {
    const stored = localStorage.getItem(metaKey(accountId))
    const parsed: unknown = stored ? JSON.parse(stored) : null
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, Display> : {}
  } catch {
    return {}
  }
}

function saveMeta(accountId: string, item: FavItem) {
  const { name, sub, addedAt } = item
  try {
    localStorage.setItem(metaKey(accountId), JSON.stringify({ ...readMeta(accountId), [itemKey(item)]: { name, sub, addedAt } }))
  } catch {
    // 隐私模式下，收藏记录仍来自服务端。
  }
}

function favoritesOptions(scope: number | null, accountId: string | undefined) {
  return queryOptions({
    queryKey: ['favorites', scope] as const,
    enabled: scope !== null && accountId !== undefined,
    queryFn: async ({ signal }) => {
      if (scope !== getQuerySession() || accountId === undefined) return empty
      const { rows } = await favoriteApi.list(signal)
      const meta = readMeta(accountId)
      return rows.map(row => {
        const display = meta[itemKey(row)]
        return { ...row, name: display?.name ?? (row.kind === 'creator' ? '达人资料暂不可用' : row.id), sub: display?.sub, addedAt: display?.addedAt ?? '' }
      })
    },
  })
}

function useFavoritesOptions() {
  const scope = useSyncExternalStore(session.subscribe, getQuerySession, getServerSession)
  const accountId = session.get()?.account.id
  return { scope, accountId, options: favoritesOptions(scope, accountId) }
}

export function useFavoritesQuery() {
  return useQuery(useFavoritesOptions().options)
}

export function useFavorites() {
  return useFavoritesQuery().data ?? empty
}

export function useFavoriteToggle(kind: FavKind, id: string) {
  const client = useQueryClient()
  const { scope, accountId, options } = useFavoritesOptions()
  const queryKey = options.queryKey
  const mutationKey = ['favorite-write', scope, kind, id] as const
  const matches = (item: Favorite) => item.kind === kind && item.id === id
  const observed = useQuery({ ...options, select: items => items.some(matches) })
  const mutation = useMutation({
    mutationKey,
    mutationFn: async ({ item, add }: { item: FavItem; add: boolean }) => {
      if (scope === null || getQuerySession() !== scope) return
      const signal = getQuerySessionSignal()
      if (add) await favoriteApi.add(item.kind, item.id, signal)
      else await favoriteApi.remove(item.kind, item.id, signal)
    },
    onMutate: async ({ item, add }) => {
      await client.cancelQueries({ queryKey, exact: true })
      if (getQuerySession() !== scope) return
      const previous = client.getQueryData(queryKey)?.find(matches)
      client.setQueryData(queryKey, (current = empty) => {
        const rest = current.filter(row => !matches(row))
        return add ? [item, ...rest] : rest
      })
      return { previous }
    },
    onSuccess: (_, { item, add }) => {
      if (add && accountId !== undefined && getQuerySession() === scope) saveMeta(accountId, item)
    },
    onError: (_, __, rollback) => {
      if (!rollback || getQuerySession() !== scope) return
      client.setQueryData(queryKey, (current = empty) => {
        const rest = current.filter(row => !matches(row))
        return rollback.previous ? [rollback.previous, ...rest] : rest
      })
    },
    onSettled: () => {
      // 等同一会话内的写入都完成，再读真值，避免覆盖其它收藏的乐观状态。
      if (getQuerySession() === scope && client.isMutating({ mutationKey: ['favorite-write', scope] }) === 1) {
        return client.invalidateQueries({ queryKey, exact: true })
      }
    },
  })

  function changeFavorite(display: Pick<Display, 'name' | 'sub'>, desired?: boolean) {
    if (scope === null || getQuerySession() !== scope || client.isMutating({ mutationKey, exact: true })) return
    if (observed.data === undefined) {
      if (observed.isError) void observed.refetch()
      return
    }
    const active = client.getQueryData(queryKey)?.some(matches) ?? false
    const add = desired ?? !active
    if (add === active) return
    mutation.mutate({ item: { kind, id, ...display, addedAt: new Date().toISOString() }, add })
    return add ? 'added' : 'removed'
  }

  return {
    active: observed.data ?? false,
    pending: observed.isFetching || mutation.isPending,
    failed: mutation.isError,
    loadFailed: observed.isError && observed.data === undefined,
    toggle: (display: Pick<Display, 'name' | 'sub'>) => changeFavorite(display),
    add: (display: Pick<Display, 'name' | 'sub'>) => changeFavorite(display, true),
  }
}
