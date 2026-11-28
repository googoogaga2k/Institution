import { useMemo, useState } from 'react'

export type SortDir = 'asc' | 'desc'
export type SortState<K extends string> = { key: K; dir: SortDir }

type Accessor<T> = (row: T) => number | string | null | undefined

/**
 * 表格排序：空值永远沉底，不参与比较。
 * 传入 accessors 而不是 keyof，是因为多数列要算过（人数、金额、日期）才能比。
 */
export function useSort<T, K extends string>(
  rows: T[],
  accessors: Record<K, Accessor<T>>,
  initial: SortState<NoInfer<K>> | null = null,
  url?: { value?: string; onChange: (value: string) => void },
) {
  const [localSort, setSort] = useState<SortState<K> | null>(initial)
  const [key, dir] = url?.value?.split(':') ?? []
  const sort: SortState<K> | null = url
    ? (key && Object.hasOwn(accessors, key) && (dir === 'asc' || dir === 'desc') ? { key: key as K, dir } : initial)
    : localSort

  const sorted = useMemo(() => {
    if (!sort) return rows
    const read = accessors[sort.key]
    if (!read) return rows
    const factor = sort.dir === 'asc' ? 1 : -1
    return rows.toSorted((a, b) => {
      const left = read(a)
      const right = read(b)
      if (left === null || left === undefined) return 1
      if (right === null || right === undefined) return -1
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * factor
      return String(left).localeCompare(String(right), 'zh-Hans-CN') * factor
    })
  }, [accessors, rows, sort])

  const toggle = (key: K) => {
    const dir = sort?.key === key && sort.dir === 'desc' ? 'asc' : 'desc'
    if (url) url.onChange(key + ':' + dir)
    else setSort({ key, dir })
  }

  return { rows: sorted, sort, toggle }
}
