import type { Boards, Shelf } from './channel-api'
import { CREATOR_OPERATION_LABELS } from './creator-labels'
import { num } from './format'
import type { Amount, DossierCharts } from './product-api'

export function numeric(raw?: Amount | null) {
  if (raw == null || (typeof raw === 'string' && !raw.trim())) return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

function channelName(name: string) {
  if (/蚂蚁|支付宝|ant_wealth/i.test(name)) return '蚂蚁财富'
  if (/天天|tiantian/i.test(name)) return '天天基金'
  if (/雪球|xueqiu/i.test(name)) return '雪球'
  if (/招行|招商银行|^cmb$/i.test(name)) return '招商银行'
  return name
}

export function channelRows(code: string, boards?: Boards, shelves: Shelf[] = []) {
  const rows = new Map<
    string,
    { name: string; platform: string; placements: Set<string>; rankings: Set<string> }
  >()
  function get(name: string) {
    const key = channelName(name)
    const row = rows.get(key) ?? {
      name: key, platform: key === '蚂蚁财富' ? '蚂蚁财富社区' : key,
      placements: new Set<string>(),
      rankings: new Set<string>(),
    }
    rows.set(key, row)
    return row
  }
  for (const b of boards?.rows ?? []) {
    if (!b.channel || b.fundCode !== code || b.rankNo <= 0) continue
    const row = get(b.channel)
    row.rankings.add([b.boardName || b.boardCode || '榜单', '第 ' + b.rankNo + ' 名', boards?.statDate].filter(Boolean).join(' · '))
  }
  for (const s of shelves) {
    if (!s.channel || s.fundCode !== code) continue
    const row = get(s.channel)
    row.placements.add(
      [s.pageName || s.pageCode, s.blockName, s.slotNo > 0 ? '第 ' + s.slotNo + ' 位' : '', s.date]
        .filter(Boolean)
        .join(' · '),
    )
  }
  return [...rows.values()]
}

export function operationName(type?: string | null) {
  return CREATOR_OPERATION_LABELS[type as keyof typeof CREATOR_OPERATION_LABELS] || '实盘操作'
}

export function portfolioReport(rows: DossierCharts['stockHoldings'], report: string) {
  const current = rows.filter((r) => (r.reportDate ?? '') === report).sort((a, b) => a.rankNo - b.rankNo)
  const previousDate = rows
    .map((r) => r.reportDate ?? '')
    .filter((d) => d && d < report)
    .sort()
    .at(-1)
  const previous = new Map(
    rows
      .filter((r) => previousDate && r.reportDate === previousDate && r.stockCode)
      .map((r) => [r.stockCode, r]),
  )
  const sectors = new Map<string, number>()
  for (const r of current) {
    const w = numeric(r.weightPct)
    if (w != null && w > 0)
      sectors.set(r.industry || '行业未披露', (sectors.get(r.industry || '行业未披露') ?? 0) + w)
  }
  const top = current.filter((r) => r.rankNo >= 1 && r.rankNo <= 10)
  const concentration =
    new Set(top.map((r) => r.rankNo)).size === 10 &&
    top.length === 10 &&
    top.every((r) => numeric(r.weightPct) != null)
      ? top.reduce((sum, r) => sum + Number(r.weightPct), 0)
      : null
  return {
    current,
    previous,
    concentration,
    sectors: [...sectors]
      .map(([name, value]) => ({ name, value, detail: name + ' · 占基金净值 ' + num(value) + '%' }))
      .sort((a, b) => b.value - a.value),
  }
}

export type FundTask = {
  title: string
  category: string
  deliverable: string
  platforms: string[]
  brief: string
  evidence?: string
}
