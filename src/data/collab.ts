import type { Campaign } from './collab-types'

/**
 * 历史合作：库里还没有合作单数据（`lktc_kol_campaign` 未建）。
 * 这里只保留契约与查询入口，**不造示例数据**——合作报价与归因笔数是客户的商务依据，
 * 编造会直接污染报价基准和复投判断。接入前页面展示字段说明占位。
 */
export const CAMPAIGN_FIELDS: { label: string; hint: string }[] = [
  { label: '品牌', hint: '合作方，基金公司或渠道' },
  { label: '形式', hint: '图文 / 视频 / 直播' },
  { label: '上线日', hint: '内容发布日' },
  { label: '报价', hint: '本次合作报价' },
  { label: '归因', hint: '合作期内被归因的成交笔数' },
  { label: '需剔除', hint: '抽样阅读中判定为异常的互动' },
]

export const DEMO_CAMPAIGNS: Campaign[] = []

export function campaignsOf(_creatorId: string): Campaign[] {
  return []
}
