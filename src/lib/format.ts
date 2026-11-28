/**
 * 金融数值的统一写法。
 *
 * 为什么必须收口成一个文件：数字能不能竖着读，一半靠字体，一半靠格式。
 * 同一个「涨跌幅」列里混进 `1.5%`、`1.50%`、`+1.5 %` 三种写法，换什么字体都对齐不了。
 * 这里只做三件事：位数固定、符号固定、零值不伪装成涨。
 *
 * 配套的字体与对齐约定见 index.css 的 `figure` 工具类与 data-page.tsx 的列常量：
 *   · 单位（亿 / 万 / %）写在表头，不写进单元格
 *   · 数字列一律右对齐，正负号占同一个符号位
 *   · 缺失值统一用一字线「—」，避免把「没采到」读成「是零」
 */

/** 缺失值占位。表格里统一用它，不用空字符串（空字符串会让右对齐看起来像漏了一格） */
export const EMPTY = '—'

const group = new Intl.NumberFormat('zh-CN', { useGrouping: true })

/** 纯数字：千分位 + 固定小数位。位数必须由调用方显式给，避免同列混排 */
export function num(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return EMPTY
  // 保留位数为 0 时不要出现 `5,842.00`
  const text = digits === 0 ? String(Math.round(value)) : value.toFixed(digits)
  const [int, frac] = text.split('.')
  const rounded = Number(int)
  // -0.00 会被读成「跌」，统一折回 0
  if (rounded === 0 && (!frac || /^0+$/.test(frac))) return digits === 0 ? '0' : (0).toFixed(digits)
  return frac ? `${group.format(rounded)}.${frac}` : group.format(rounded)
}

/**
 * 带正负号的数值：涨用 +，跌用 −（U+2212，不是连字符）。
 * 为什么用 U+2212：数学负号在 Inter 里与 + 等宽（都等于一个数字位），
 * 竖排时符号列的左边缘是齐的；连字符是标点宽度，会左移半格。
 * 零值不带符号——「+0.00%」在金融语境里等于宣称上涨。
 */
export function signed(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return EMPTY
  const magnitude = num(Math.abs(value), digits)
  if (Number(magnitude.replace(/,/g, '')) === 0) return magnitude
  return `${value > 0 ? '+' : '\u2212'}${magnitude}`
}

/** 流水金额：区分没有金额、实际零值与不足 0.01 万元的小额。 */
export function tradeYuan(value: number | null, withSign = false): string {
  if (value === null || !Number.isFinite(value)) return EMPTY
  if (value === 0) return '0'
  const amount = Math.abs(value)
  const sign = value < 0 ? '−' : withSign ? '+' : ''
  return amount < 100 ? `${sign}${group.format(amount)} 元` : `${sign}${num(amount / 10_000)} 万`
}

/** 百分比：符号 + 两位小数 + %（% 由这里统一追加，单元格里不要再写一遍） */
export function pct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return EMPTY
  return `${signed(value, digits)}%`
}

/** 名次：形如 617 / 3741，两侧都不带符号，右对齐后斜杠列是齐的 */
export function rank(no: number | null | undefined, total: number | null | undefined): string {
  if (no === null || no === undefined || total === null || total === undefined) return EMPTY
  return `${num(no, 0)} / ${num(total, 0)}`
}

/** 亿元口径的金额：只给数字，单位「亿」放表头 */
export function yi(value: number | null | undefined, digits = 1): string {
  return num(value, digits)
}

/**
 * 涨跌语义色：红涨绿跌，零值走中性色（不用 positive，那会让「没动」看起来像涨）。
 * 返回的是 class 名，和 index.css 的 --positive / --negative 对齐。
 */
export function tone(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) return 'text-muted-foreground'
  return value > 0 ? 'text-positive' : 'text-negative'
}
