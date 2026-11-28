import { numeric } from './fund-operations'
import type { DossierCharts } from './product-api'

export function weightedBehavior(rows: DossierCharts['behavior'], field: 'holdDays' | 'tradeFreq') {
  const populated = rows.filter((r) => r.count != null && r.count > 0)
  if (
    !populated.length ||
    rows.some((r) => r.count == null) ||
    populated.some((r) => numeric(r[field]) == null)
  )
    return null
  return (
    populated.reduce((sum, r) => sum + Number(r[field]) * r.count!, 0) /
    populated.reduce((sum, r) => sum + r.count!, 0)
  )
}
