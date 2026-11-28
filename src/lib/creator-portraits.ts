import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import { creatorApi } from './creator-api'

type Portraits = Record<string, string>
function mergePortraits(queries: UseQueryResult<Portraits>[]): Portraits {
  return Object.assign({}, ...queries.map(query => query.data))
}

/** 与可见名单一起批量取头像，独立失败时名单仍可操作。 */
export function useCreatorPortraits(ids: string[]) {
  const sorted = [...new Set(ids.filter(id => /^[1-9]\d{0,18}$/.test(id)))].sort()
  const chunks: string[][] = []
  for (let i = 0; i < sorted.length; i += 80) chunks.push(sorted.slice(i, i + 80))
  return useQueries({ queries: chunks.map(chunk => ({
    queryKey: ['creator-portraits', chunk],
    queryFn: ({ signal }: { signal: AbortSignal }) => creatorApi.portraits(chunk, signal),
    staleTime: 300_000,
  })), combine: mergePortraits })
}
