/**
 * ⚠️ 模拟数据，不是采集结果。
 *
 * 财经资讯需要独立的资讯源采集 + 正文归档（见 docs/collect-requirements.md P1-4），
 * 现在没有。这里只放几条示例，让「市场行情 → 资讯筛选 → 正文 → 关联基金」这条动线
 * 在界面上成立，每条带 `demo: true`，界面必须显示「示例」。
 *
 * 接入后整文件删除，由 `GET /api/institution/market/news` 与
 * `GET /api/institution/market/news/{id}` 替换。
 */

export type NewsItem = {
  id: string
  title: string
  source: string
  publishedAt: string
  /** 行业或主题标签，用于筛选与归类 */
  tags: string[]
  /** 关联基金代码；点标题看资讯，点基金跳基金详情 */
  related: Array<{ code: string; name: string }>
  /** 正文：P1-4 采集未落地前为示例文本，不是真实报道 */
  body: string[]
  demo: true
}

export const NEWS_ITEMS: NewsItem[] = [
  {
    id: 'n1',
    title: '半导体设备国产化率继续抬升，机构关注点转向订单能见度',
    source: '证券时报',
    publishedAt: '2026-11-13',
    tags: ['半导体', '国产替代'],
    related: [
      { code: '012345', name: '广发中证半导体 ETF 联接 A' },
      { code: '017811', name: '东方人工智能主题混合C' },
    ],
    body: [
      '多家机构在最新策略报告中把半导体设备板块的关注点，从国产化率本身转向了订单能见度。',
      '一位受访基金经理表示，设备厂商的在手订单与交付节奏，比单纯的份额数字更能解释下一年的业绩弹性。',
      '不过估值已经反映了相当一部分预期，短期波动可能加大，建议结合产品持仓结构判断相关基金的暴露程度。',
    ],
    demo: true,
  },
  {
    id: 'n2',
    title: '金价高位震荡，黄金 ETF 份额连续三周净流入',
    source: '中国基金报',
    publishedAt: '2026-11-12',
    tags: ['黄金', '商品'],
    related: [{ code: '008987', name: '广发上海金 ETF 联接 C' }],
    body: [
      '近期金价在高位窄幅震荡，但境内黄金 ETF 的份额已连续三周净流入。',
      '从渠道反馈看，配置型资金的占比高于交易型资金，持有周期明显拉长。',
      '机构提示，若实际利率预期反转，短期回撤幅度可能超过上半年均值。',
    ],
    demo: true,
  },
  {
    id: 'n3',
    title: '红利低波策略年内超额收敛，机构提示估值切换风险',
    source: '财新',
    publishedAt: '2026-11-11',
    tags: ['红利', '策略'],
    related: [{ code: '010377', name: '广发恒生高股息 ETF 联接 C' }],
    body: [
      '红利低波指数今年相对宽基的超额收益明显收敛，部分月份甚至跑输。',
      '机构认为核心原因是高股息资产的估值已经被充分定价，后续收益更多来自股息本身而非估值抬升。',
      '对以红利为卖点的产品，建议同时观察持有人结构与赎回节奏。',
    ],
    demo: true,
  },
  {
    id: 'n4',
    title: '医药板块三季报分化明显，创新药与器械走出两条线',
    source: '第一财经',
    publishedAt: '2026-11-10',
    tags: ['医药', '业绩'],
    related: [],
    body: [
      '三季报显示，创新药企业的收入增速与器械板块明显分化。',
      '出海授权带来的现金流正在改变部分公司的研发费用结构，而器械端仍受集采节奏影响。',
      '主题型基金的持仓集中度因此成为比赛道标签更重要的判断依据。',
    ],
    demo: true,
  },
  {
    id: 'n5',
    title: '公募费率改革进入第三阶段，被动产品竞争加剧',
    source: '上海证券报',
    publishedAt: '2026-11-08',
    tags: ['政策', '费率'],
    related: [],
    body: [
      '费率改革进入交易与销售环节，被动产品的综合持有成本进一步下降。',
      '渠道端反馈，同类指数产品之间的费率差异正被放大比较，规模向头部产品集中的速度加快。',
      '对基金公司而言，展位与内容曝光的性价比需要重新评估。',
    ],
    demo: true,
  },
]

/** 筛选项直接由数据推导，不另写一份标签表，避免两边不同步 */
export const NEWS_TAGS = ['全部', ...new Set(NEWS_ITEMS.flatMap(item => item.tags))]
