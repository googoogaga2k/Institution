import type { CreatorDetail, CreatorPost, Operation } from './creator-api'
import type { ProductEvidence } from './sentiment-api'

/** 同日、同一作者、同一份额才关联公开发言。它是核对材料，不能据此推断交易动机或跟买。 */
export function tradePost(creatorId: string, row: Operation, posts: readonly CreatorPost[]) {
  if (!row.date) return undefined
  const date = row.date.slice(0, 10)
  return posts.find(post => post.bloggerId === creatorId && post.publishedAt?.slice(0, 10) === date &&
    post.fundCodes.some(code => code === row.fundCode || code === row.targetFundCode))
}

export function creatorFollowup(profile: CreatorDetail, authorizedCodes: readonly string[], evidence: readonly ProductEvidence[]) {
  const codes = new Set(authorizedCodes)
  const owned = profile.holdings.filter(h => h.fundCode && codes.has(h.fundCode))
    .sort((a, b) => Number(b.amount) - Number(a.amount))
  const primary = owned[0]
  const negative = evidence.find(post => post.tone === 'negative')
  const feature = negative ?? evidence[0]
  const name = profile.name || '未命名达人'
  const fundName = primary?.fundName || primary?.fundCode
  const subject = negative ? name + ' · 社区讨论核查' : primary ? name + ' · ' + fundName + '持仓复盘' : name + ' · 达人资料复核'
  const reason = negative ? '近90天已采集到负面讨论，建议先核对原帖语境，再决定回应。'
    : primary ? '最新快照显示达人持有本公司 ' + owned.length + ' 只基金，可围绕「' + fundName + '」准备内容复盘。'
    : '建议先核对达人的公开实盘记录和内容，补充合作判断所需的证据。'
  const plan = negative ? '核实讨论涉及的产品、平台和诉求，整理回应依据。'
    : primary ? '对照近期调仓、累计收益与原帖，整理该基金的图文复盘需求。'
    : '汇总近期操作，匹配可关联的基金和社区内容。'
  // 舆情工单围绕原帖标的，禁止把无关的第一重仓自动带入。
  const code = negative ? negative.fundCode : primary?.fundCode
  const fund = code && codes.has(code) ? code : undefined
  const brief = ['达人档案 ' + profile.id, reason, plan, profile.holdingDate && '持仓快照 '+profile.holdingDate,
    !negative && primary && fundName+' · '+primary.amount+' 元', feature?.title && '相关讨论：'+feature.title].filter(Boolean).join('\n')
  return { subject, reason, plan, fund, brief, feature, evidenceRef: negative?.ref }
}
