import { memberList } from './member-list'
import { useSyncExternalStore } from 'react'

/**
 * 对比篮：跨页面的全局选择。
 *
 * 为什么是全局而不是某个页面的状态：
 * 「对比」这个动作的对象是实体（基金 / 公司 / 达人），不是页面。
 * 用户在基金详情看到一只、在同业列表又看到一只、在达人页看到一位，
 * 想凑到一起比——如果对比只存在于某一页，这个动作就走不通。
 *
 * 所以这里把「选了谁」放在一个跨路由的 store 里，页面只负责提供
 * 「加入对比」这个动作，不负责保存选中项。
 * 选中项落 localStorage，刷新和跨标签页都不丢。
 */
export type CompareKind = 'fund' | 'company' | 'creator'

export type CompareItem = {
  kind: CompareKind
  /** fund: shareCode；company: owner；creator: creatorId */
  id: string
  name: string
  /** 副信息：基金显示代码，公司显示本司/同业，达人显示平台 */
  sub?: string
}

export const COMPARE_MAX = 6

export const KIND_LABEL: Record<CompareKind, string> = {
  fund: '基金',
  company: '基金公司',
  creator: '达人',
}

const list = memberList<CompareItem>('lktc.institution.compare', (item): item is CompareItem =>
  !!item && typeof item === 'object' && 'kind' in item && ['fund', 'company', 'creator'].includes(String(item.kind))
  && 'id' in item && typeof item.id === 'string' && 'name' in item && typeof item.name === 'string', COMPARE_MAX)

const keyOf = (kind: CompareKind, id: string) => `${kind}:${id}`

export const compare = {
  subscribe: list.subscribe,
  get: list.get,
  has(kind: CompareKind, id: string) {
    return list.get().some(item => keyOf(item.kind, item.id) === keyOf(kind, id))
  },
  /** 返回加入后的状态，方便按钮提示「已加入 / 已移除 / 已满」 */
  toggle(item: CompareItem): 'added' | 'removed' | 'full' {
    const items = list.get()
    const exists = items.some(row => keyOf(row.kind, row.id) === keyOf(item.kind, item.id))
    if (exists) {
      list.set(items.filter(row => keyOf(row.kind, row.id) !== keyOf(item.kind, item.id)))
      return 'removed'
    }
    if (items.length >= COMPARE_MAX) return 'full'
    list.set([...items, item])
    return 'added'
  },
  remove(kind: CompareKind, id: string) {
    list.set(list.get().filter(row => keyOf(row.kind, row.id) !== keyOf(kind, id)))
  },
  clear() {
    list.set([])
  },
}

export function useCompare() {
  return useSyncExternalStore(compare.subscribe, compare.get, () => [])
}
