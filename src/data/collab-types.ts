export type Campaign = {
  id: string
  creatorId: string
  /** 合作品牌＝基金公司或渠道 */
  brand: string
  form: '图文' | '视频' | '直播'
  /** 上线日 */
  startDay: string
  /** 合作报价（元） */
  fee: number
  /** 合作期内被归因的成交笔数 */
  attributedTrades: number
  /** 抽样阅读与需要剔除的互动数 */
  sampledReads: number
  flaggedInteractions: number
}
