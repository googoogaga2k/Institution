import { defaultParseSearch } from '@tanstack/react-router'

/**
 * 一级入口：按「今天该跟进什么 → 市场有什么机会 → 平台在推谁 → 谁在说我们 → 谁在买」排。
 * 每个一级只回答一个问题，跨域的关联靠实体链接（基金 / 达人 / 公司）而不是复制页面。
 */
export const NAV = [
  { to: '/overview', label: '经营概览' },
  { to: '/content-services', label: '内容服务' },
  // { to: '/market', label: '市场行情' }, // 暂下线市场行情入口
  { to: '/peers', label: '基金与同业' },
  { to: '/creators', label: '达人库' },
  { to: '/channels', label: '渠道分析' },
  { to: '/sentiment', label: '舆情监测' },
] as const

export type NavKey = (typeof NAV)[number]['to']

export function parseWorkspaceSearch(raw: string) {
  const parsed: Record<string, unknown> = { ...defaultParseSearch(raw) }
  const params = new URLSearchParams(raw)
  // 直达链接里的基金代码和长 ID 都是标识，不能经由 JavaScript number。
  for (const key of ['fund', 'fundCode', 'id', 'ids', 'version', 'news']) {
    const values = params.getAll(key)
    if (values.length === 1 && /^[0-9]+$/.test(values[0])) parsed[key] = values[0]
  }
  return parsed
}
