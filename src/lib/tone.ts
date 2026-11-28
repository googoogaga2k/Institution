/** 分类色：严格从 VTRON --chart-1 ~ --chart-5 与 --foreground 中性阶梯取色，严禁硬编码十六进制色值 */
export const SERIES = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-3)',
  'var(--destructive)',
  'var(--secondary)',
  'var(--input)',
] as const

/** 文字色：流入 / 申购走红，流出 / 赎回走绿（A 股习惯） */
export const INFLOW = 'text-positive'
export const OUTFLOW = 'text-negative'
