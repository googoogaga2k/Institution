import type { CompareResult } from '@/lib/compare-api'
import type { CompareItem, CompareKind } from '@/lib/compare'
import { EMPTY, num } from '@/lib/format'

/**
 * 对比表的指标口径。公司和达人各一套行，输出同一种结构，组件只负责渲染。
 *
 * 数据全部来自 GET /portal/pc/compare；后端算不出或不适用于该实体的字段
 * 统一「未采集 / 未观察」，不补 0。better = 'max' / 'min' 时标出最优项。
 */
export type CompareCell = ({ text: string; muted?: boolean } | { changePct: number }) & {
  /** 参与「最优」比较的原始值 */
  raw?: number | null
}

export type CompareRow = {
  key: string
  label: string
  better?: 'max' | 'min'
  cell: (item: CompareItem, data: CompareResult | undefined) => CompareCell
}

const plain = (text: string): CompareCell => ({ text })
const muted = (text: string): CompareCell => ({ text, muted: true })
const missing = (): CompareCell => muted(EMPTY)
const notWatched = (): CompareCell => muted('未观察')

const num2 = (value: number | string | null | undefined): number | null => {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/** 金额按「万」展示，与全站 wan 口径一致 */
const wan = (value: number): string => `${num(value / 1e4, 2)} 万`

/** 万为单位的金额格：正负着色不适用（金额没有涨跌语义），只参与最优比较 */
const wanCell = (value: number | string | null | undefined): CompareCell => {
  const parsed = num2(value)
  if (parsed === null) return missing()
  return { text: wan(parsed), raw: parsed }
}

// ================================================================ 公司：产品 / 规模 / 榜单 / 达人

export const COMPANY_ROWS: CompareRow[] = [
  {
    key: 'side',
    label: '身份',
    cell: (item, data) => (data?.companies.find(row => row.owner === item.id)?.isUs ? plain('本公司') : muted('同业')),
  },
  {
    key: 'funds',
    label: '旗下基金',
    better: 'max',
    cell: (item, data) => {
      const row = data?.companies.find(row => row.owner === item.id)
      if (!row) return missing()
      return { text: `${row.fundCount} 只`, raw: row.fundCount }
    },
  },
  {
    key: 'aum',
    label: '规模合计',
    better: 'max',
    cell: (item, data) => {
      const aum = num2(data?.companies.find(row => row.owner === item.id)?.aumTotal)
      return aum === null ? missing() : { text: `${num(aum / 1e8, 0)} 亿`, raw: aum }
    },
  },
  {
    key: 'boards',
    label: '在榜组合',
    better: 'max',
    cell: (item, data) => {
      const row = data?.companies.find(row => row.owner === item.id)
      if (!row) return missing()
      if (row.boardCount === 0) return muted('未上榜')
      return { text: `${row.boardCount} 只`, raw: row.boardCount }
    },
  },
  {
    key: 'best',
    label: '最好名次',
    better: 'min',
    cell: (item, data) => {
      const best = data?.companies.find(row => row.owner === item.id)?.bestRank
      if (best === null || best === undefined) return muted(EMPTY)
      return { text: `第 ${best} 名`, raw: best }
    },
  },
  {
    key: 'creators',
    label: '覆盖达人',
    better: 'max',
    cell: (item, data) => {
      const row = data?.companies.find(row => row.owner === item.id)
      if (!row) return missing()
      if (row.creatorCount === null || row.creatorCount === undefined) return notWatched()
      return { text: `${row.creatorCount} 人`, raw: row.creatorCount }
    },
  },
  {
    key: 'holdings',
    label: '达人持仓市值',
    better: 'max',
    cell: (item, data) => {
      const row = data?.companies.find(row => row.owner === item.id)
      if (!row) return missing()
      if (row.holdingValue === null || row.holdingValue === undefined) return notWatched()
      return wanCell(row.holdingValue)
    },
  },
]

// ================================================================ 达人：粉丝 / 持仓 / 动作

export const CREATOR_ROWS: CompareRow[] = [
  {
    key: 'fans',
    label: '粉丝',
    better: 'max',
    cell: (item, data) => {
      const fans = data?.creators.find(row => row.id === item.id)?.fans
      if (!fans) return missing()
      const parsed = Number(fans)
      return { text: Number.isFinite(parsed) ? parsed.toLocaleString('zh-CN') : fans, raw: parsed }
    },
  },
  {
    key: 'holding',
    label: '持仓市值',
    better: 'max',
    cell: (item, data) => {
      const row = data?.creators.find(row => row.id === item.id)
      if (!row) return missing()
      if (row.holdingValue === null || row.holdingValue === undefined) return notWatched()
      return wanCell(row.holdingValue)
    },
  },
  {
    key: 'funds',
    label: '覆盖产品',
    better: 'max',
    cell: (item, data) => {
      const row = data?.creators.find(row => row.id === item.id)
      if (!row) return missing()
      if (row.holdingFunds === null || row.holdingFunds === undefined) return notWatched()
      return { text: `${row.holdingFunds} 只`, raw: row.holdingFunds }
    },
  },
  {
    key: 'net30',
    label: '近 30 天净买入',
    better: 'max',
    cell: (item, data) => {
      const row = data?.creators.find(row => row.id === item.id)
      if (!row) return missing()
      const net = num2(row.net30)
      if (net === null) return notWatched()
      if (net === 0) return muted(EMPTY)
      return { text: wan(net), tone: net > 0 ? 'positive' : 'negative', raw: net }
    },
  },
]

export const ROWS_BY_KIND: Record<Exclude<CompareKind, 'fund'>, CompareRow[]> = {
  company: COMPANY_ROWS,
  creator: CREATOR_ROWS,
}
