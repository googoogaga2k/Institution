/**
 * 机构端 PC · 批量对比资源。
 *
 * GET /portal/pc/compare?kind=fund|company|creator&ids=a,b,c
 * 一次带回同 kind 实体的可比指标；后端算不出的字段为 null，前端按「未采集」展示。
 */
import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'
import type { CompareKind } from '@/lib/compare'

const BASE = '/portal/pc'

export type CompareFund = {
  code: string
  name: string | null
  company: string | null
  type: string | null
  isUs: boolean
  sizeYuan: number | string | null
  return1y: number | string | null
  rankNo: number | null
  rankCount: number | null
  holders: number | null
  net30: number | string | null
}

export type CompareCompany = {
  owner: string
  isUs: boolean
  fundCount: number
  aumTotal: number | string | null
  boardCount: number
  bestRank: number | null
  creatorCount: number | null
  holdingValue: number | string | null
}

export type CompareCreator = {
  id: string
  name: string | null
  fans: string | null
  /** 数据更新日期（与达人列表同源） */
  updated: string | null
  holdingValue: number | string | null
  holdingFunds: number | null
  net30: number | string | null
}

export type CompareResult = {
  kind: CompareKind
  funds: CompareFund[]
  companies: CompareCompany[]
  creators: CompareCreator[]
}

export const compareKeys = {
  rows: (kind: CompareKind, ids: string[]) => ['compare', kind, ids.join(',')] as const,
}

export function useCompareRows(kind: CompareKind, ids: string[]) {
  return useQuery({
    queryKey: compareKeys.rows(kind, ids),
    queryFn: ({ signal }) =>
      pcRequest<CompareResult>('/compare', {
        base: BASE,
        params: { kind, ids: ids.join(',') },
        token: session.get()?.token,
        signal,
      }),
    enabled: ids.length > 0,
    staleTime: 60_000,
  })
}

/** 后端单次最多对比 20 个实体 */
const COMPARE_LIMIT = 20

/**
 * 一次要对比任意多个实体（收藏页）：按后端上限分批，再合并成一份结果。
 *
 * <p>收藏 50 位达人 = 3 个请求，而不是「每位达人一个 /creators/{id}」的 50 个请求 ——
 * 后者每个请求在后端都要构造一次整屏快照，是最典型的请求放大。
 */
export function useCompareRowsAll(kind: CompareKind, ids: string[]) {
  const key = ids.join(',')
  const chunks = useMemo(() => {
    const list = key === '' ? [] : key.split(',')
    const out: string[][] = []
    for (let i = 0; i < list.length; i += COMPARE_LIMIT) out.push(list.slice(i, i + COMPARE_LIMIT))
    return out
  }, [key])

  const queries = useQueries({
    queries: chunks.map(chunk => ({
      queryKey: compareKeys.rows(kind, chunk),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        pcRequest<CompareResult>('/compare', {
          base: BASE,
          params: { kind, ids: chunk.join(',') },
          token: session.get()?.token,
          signal,
        }),
      staleTime: 60_000,
    })),
  })

  return useMemo(() => {
    const merged: CompareResult = { kind, funds: [], companies: [], creators: [] }
    for (const query of queries) {
      const data = query.data
      if (!data) continue
      merged.funds.push(...data.funds)
      merged.companies.push(...data.companies)
      merged.creators.push(...data.creators)
    }
    return {
      data: merged,
      isLoading: queries.some(query => query.isLoading),
      isError: queries.some(query => query.isError),
      retry: () => queries.filter(query => query.isError).forEach(query => void query.refetch()),
    }
  }, [queries, kind])
}
