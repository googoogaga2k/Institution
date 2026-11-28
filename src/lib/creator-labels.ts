import { EMPTY } from './format'

export function creatorDisplayName(name: string | null | undefined, id: string | null | undefined) {
  const label = name?.trim()
  return label && label !== id ? label : '未命名达人'
}

// 与管理后台的账号属性、风格偏好字典使用相同的码值和文案。
export const CREATOR_ATTRIBUTES = [
  { value: 'equity', label: '股基' },
  { value: 'bond', label: '债基' },
] as const

export const CREATOR_OPERATION_LABELS = { buy: '买入', sell: '卖出', convert: '转换', plan: '定投' } as const
export const CREATOR_OPERATION_COLORS = { buy: 'red', sell: 'green', convert: 'purple', plan: 'blue' } as const
export const CREATOR_RATING_LABELS: Record<string, string> = { top: '头部', quality: '优质', regular: '普通' }
export const CREATOR_RISK_LABELS: Record<string, string> = { low: '低风险', medium: '中风险', high: '高风险' }
export const CREATOR_RATING_FILTERS = { ...CREATOR_RATING_LABELS, unmarked: '未评级' }
export const CREATOR_RISK_FILTERS = { ...CREATOR_RISK_LABELS, unmarked: '未标注风险' }
export const CREATOR_FAN_BANDS = {
  gte100w: '100 万以上',
  '50w100w': '50–100 万',
  '10w50w': '10–50 万',
  lt10w: '10 万以下',
  unknown: '未采集',
}

const STYLE_LABELS: Record<string, string> = {
  tech: '科技', med: '医药', consume: '消费', finance: '金融',
  newenergy: '新能源', military: '军工', cycle: '周期', growth: '成长',
  value: '价值', finance_news: '财经',
}

export function creatorAttributeLabel(value: string | null | undefined) {
  const label = value?.trim()
  return CREATOR_ATTRIBUTES.find(item => item.value === label || item.label === label)?.label
}

export function creatorStylesLabel(value: string | null | undefined) {
  const tags = value?.split(/[,，、;；|]/).map(item => item.replace(/^[\s\["']+|[\s\]"']+$/g, ''))
  const labels = [...new Set(tags?.map(item =>
    Object.hasOwn(STYLE_LABELS, item) ? STYLE_LABELS[item] : (/\p{Script=Han}/u.test(item) ? item : '')
  ).filter(Boolean))]
  return labels.length ? labels.join('、') : EMPTY
}
