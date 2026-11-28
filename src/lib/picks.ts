/**
 * 选题篮：跨页累积的临时清单。
 *
 * 为什么是全局浮层而不是一个页面：运营的动作是「在行情/舆情里看到线索 → 攒起来 → 交给内容同事」，
 * 中间不应该要求他先跳到某个「选题页」再重新找一遍。所以这里只做最小持久化（本地），
 * 条目由页面自己决定加什么（基金 + 来源 + 一句备注），篮子只负责去重、计数、导出。
 */

import { memberList } from './member-list'

export type PickSource = 'market' | 'sentiment' | 'peers' | 'channels'

export type Pick = {
  /** 去重键：同一来源同一条线索只留一条 */
  key: string
  code: string
  name: string
  source: PickSource
  /** 一句话说明「为什么值得做」，提交时直接变成选题理由 */
  note: string
  at: string
  sample?: boolean
}

const SOURCE_LABEL: Record<PickSource, string> = {
  market: '市场行情',
  sentiment: '舆情',
  peers: '同业',
  channels: '渠道',
}

export function pickSourceLabel(source: PickSource) {
  return SOURCE_LABEL[source]
}

const list = memberList<Pick>('lktc.institution.picks', (item): item is Pick =>
  !!item && typeof item === 'object' && 'key' in item && typeof item.key === 'string'
  && 'name' in item && typeof item.name === 'string', 60)

export const picks = {
  subscribe: list.subscribe,
  get: list.get,
  has(key: string) {
    return list.get().some(item => item.key === key)
  },
  add(pick: Pick) {
    if (list.get().some(item => item.key === pick.key)) return
    list.set([pick, ...list.get()])
  },
  remove(key: string) {
    list.set(list.get().filter(item => item.key !== key))
  },
  toggle(pick: Pick) {
    if (list.get().some(item => item.key === pick.key)) list.set(list.get().filter(item => item.key !== pick.key))
    else list.set([pick, ...list.get()])
  },
  clear(sample = false) {
    list.set(list.get().filter(item => Boolean(item.sample) !== sample))
  },
}
