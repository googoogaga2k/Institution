import { useQuery } from '@tanstack/react-query'
import { pcRequest } from './api'
import { session } from './session'

export type Resource = 'funds' | 'creators'
export type CollectedSource = { replyNo: number; op: string; channel: string; schemaVersion: number }
type Run = { runId: string | null; finishedAt: string | null; sources: CollectedSource[]; monthlyBrowseText: string | null }
export type CollectedField = { nodeNo: number; jsonPointer: string; nodeType: string; scalarValue: string | null }
type FieldPage = { items: CollectedField[]; nextAfterNode: number | null }
const base = '/portal/pc'

export function collectedPath(resource: Resource, subject: string) {
  return '/' + resource + '/' + encodeURIComponent(subject) + '/collected-data'
}

export function useCollectedRun(resource: Resource, subject: string) {
  const path = collectedPath(resource, subject)
  return useQuery({
    queryKey: ['collected-data', path],
    queryFn: ({ signal }) => pcRequest<Run>(path, { base, token: session.get()?.token, signal }),
    staleTime: 30_000,
  })
}

export function readFieldPage(path: string, runId: string, source: CollectedSource, filter: string,
  afterNode: number | null | undefined, signal: AbortSignal, limit?: number) {
  return pcRequest<FieldPage>(path + '/' + runId + '/' + source.replyNo, {
    base, token: session.get()?.token, signal,
    params: { schemaVersion: source.schemaVersion, afterNode, path: filter, limit },
  })
}
