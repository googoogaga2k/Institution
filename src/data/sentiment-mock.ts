/**
 * ⚠️ 模拟数据，不是采集结果。
 *
 * 舆情侧目前只有「按关键词抓小红书笔记」，没有按主体归档、没有情绪判定、没有事件聚合。
 * 这里的数据只为把页面结构与交互先跑通（双栏瀑布流 + 右侧详情 + 三主体切换），
 * 每一条都带 `demo: true`，界面上必须显示「示例」标记。
 *
 * 等 `docs/collect-requirements.md` 里的 P1-3 落地后，整个文件删除，
 * 由 `GET /api/institution/sentiment` 替换；字段名与 `src/mocks/sentiment.json` 对齐。
 */

export type SentimentSubject = 'company' | 'fund' | 'creator'

export type SentimentTone = 'positive' | 'neutral' | 'negative'

export type SentimentItem = {
  id: string
  subject: SentimentSubject
  /** 主体名称，用于展示与跳转 */
  subjectName: string
  /** 主体定位：基金代码 / 公司名 / 达人 id，用于跳转到实体详情页 */
  subjectKey: string
  /** 来源平台（小红书 / 雪球 / 微博 / 知乎），既当资讯源也当讨论阵地 */
  platform: string
  tone: SentimentTone
  title: string
  /** 列表里的两行摘要 */
  excerpt: string
  /** 详情面板正文，按段落 */
  body: string[]
  /** 互动热度：点赞 + 评论 */
  heat: number
  /** 发布日期 YYYY-MM-DD */
  publishedAt: string
  /** 发布时刻 HH:mm，仅详情面板元数据用 */
  time?: string
  /** 是否热点（详情面板「热点」徽标） */
  hot?: boolean
  /** 是否重要（详情面板「重要」徽标） */
  important?: boolean
  /** 标签：平台 + 主题词，用于详情面板归类 */
  tags: string[]
  demo: true
}

/** 观察「现在」：相对时间由此推算，保持和页面一致的演示口径 */
export const SENTIMENT_NOW = '2026-11-14'

/** 观察日往前推 n 天，让「近 7 天 / 近 30 天」两个区间都有东西 */
const DAYS_AGO = (offset: number) => {
  const stamp = Date.parse(`${SENTIMENT_NOW}T00:00:00Z`) - offset * 86400000
  return new Date(stamp).toISOString().slice(0, 10)
}

export const SENTIMENT_ITEMS: SentimentItem[] = [
  {
    id: 's1',
    subject: 'fund',
    subjectName: '东方人工智能主题混合C',
    subjectKey: '017811',
    platform: '小红书',
    tone: 'positive',
    title: '这只 AI 主题基我拿了三个月，回撤比预期小',
    excerpt: '仓位不重，但涨的时候跟得上，跌的时候也没有想象中那么猛，先继续拿着。',
    body: [
      '博主晒了三个月的持仓截图，整体仓位控制在两成以内，认为 AI 主题属于高波动赛道，仓位比择时更重要。',
      '评论区多数跟帖表示「回撤确实比想象中小」，但也有人提醒同类产品分化很大，不能只看这一只。',
    ],
    heat: 1286,
    publishedAt: DAYS_AGO(0),
    time: '09:42',
    hot: true,
    tags: ['小红书', 'AI 主题', '持有体验'],
    demo: true,
  },
  {
    id: 's2',
    subject: 'fund',
    subjectName: '广发上海金 ETF 联接 C',
    subjectKey: '008987',
    platform: '雪球',
    tone: 'neutral',
    title: '黄金这波还能追吗？先看仓位再决定',
    excerpt: '讨论集中在金价位置和持有成本，多数人选择不加不减。',
    body: [
      '帖子把金价近半年的位置和自己的持有成本做了对比，结论是「已经在车上的别动，没上车的别追」。',
      '高赞评论补充：配置型资金占比高于交易型，持有周期被拉长，短期波动可以忽略。',
    ],
    heat: 842,
    publishedAt: DAYS_AGO(1),
    time: '21:15',
    tags: ['雪球', '黄金', '仓位'],
    demo: true,
  },
  {
    id: 's3',
    subject: 'company',
    subjectName: '广发基金',
    subjectKey: '广发基金',
    platform: '微博',
    tone: 'negative',
    title: '同一家公司的两只产品业绩差这么多，怎么选的',
    excerpt: '质疑点集中在同类产品的业绩分化，以及持有体验与宣传口径的落差。',
    body: [
      '原博贴出自家持有的两只同赛道产品近一年收益差超过 30 个百分点，质疑公司内部的资源倾斜。',
      '评论区出现多个同类案例，讨论从单只产品扩散到「同一家公司的同类产品该怎么挑」。',
    ],
    heat: 2140,
    publishedAt: DAYS_AGO(2),
    time: '13:08',
    hot: true,
    important: true,
    tags: ['微博', '业绩分化', '广发基金'],
    demo: true,
  },
  {
    id: 's4',
    subject: 'creator',
    subjectName: '养基笔记',
    subjectKey: '2119000000000000206',
    platform: '小红书',
    tone: 'negative',
    title: '跟了某博主三个月，回撤的时候他一句话都没说',
    excerpt: '争议集中在「买入时高调、回撤时沉默」，评论区有多人附和。',
    body: [
      '楼主复盘了自己跟投一位财经博主的三个月，指出对方在买入节点高频发声，而在回撤期几乎不更新。',
      '多位用户在评论区表示有同感，认为「该出来说话的时候沉默，是最伤信任的」。',
    ],
    heat: 963,
    publishedAt: DAYS_AGO(3),
    time: '18:31',
    tags: ['小红书', '跟投', '信任'],
    demo: true,
  },
  {
    id: 's5',
    subject: 'company',
    subjectName: '东方基金',
    subjectKey: '东方基金',
    platform: '知乎',
    tone: 'neutral',
    title: '中小基金公司的 AI 主题产品，值不值得配置',
    excerpt: '讨论偏理性，主要在比较规模与持仓集中度。',
    body: [
      '回答从管理规模、持仓集中度和跟踪误差三个角度，比较了几家中小基金公司的 AI 主题产品。',
      '结论偏中性：产品本身没问题，但规模小意味着流动性与申赎体验要单独评估。',
    ],
    heat: 517,
    publishedAt: DAYS_AGO(4),
    time: '10:55',
    tags: ['知乎', 'AI 主题', '中小基金公司'],
    demo: true,
  },
  {
    id: 's6',
    subject: 'fund',
    subjectName: '广发中证半导体 ETF 联接 A',
    subjectKey: '012345',
    platform: '小红书',
    tone: 'positive',
    title: '半导体回调我加了两次，成本摊下来还行',
    excerpt: '内容以晒持仓和摊薄成本为主，情绪偏乐观。',
    body: [
      '博主记录了两次加仓的时点与成本，认为回调是定投半导体主题的好机会。',
      '评论区有人提醒别把联接基金当股票做，波动会被一层指数再稀释。',
    ],
    heat: 1730,
    publishedAt: DAYS_AGO(5),
    time: '22:04',
    hot: true,
    tags: ['小红书', '半导体', '定投'],
    demo: true,
  },
  {
    id: 's7',
    subject: 'creator',
    subjectName: '量化小张',
    subjectKey: '2119000000000000207',
    platform: '雪球',
    tone: 'neutral',
    title: '关于我为什么把仓位换到红利低波',
    excerpt: '有读者追问换仓时点，作者给了自己的判断依据。',
    body: [
      '作者复盘了从成长切到红利低波的逻辑：不是看空，而是降低波动以匹配自己的现金流需求。',
      '问答区有用户追问具体时点，作者强调「分三批换，不赌单日」。',
    ],
    heat: 388,
    publishedAt: DAYS_AGO(6),
    time: '15:20',
    tags: ['雪球', '红利低波', '调仓'],
    demo: true,
  },
  {
    id: 's8',
    subject: 'fund',
    subjectName: '广发恒生高股息 ETF 联接 C',
    subjectKey: '010377',
    platform: '微博',
    tone: 'negative',
    title: '分红公告看不懂，到底是分了我的本金吗',
    excerpt: '典型误解型负面，需要一条解释性内容回应。',
    body: [
      '原博对分红公告的理解出现偏差，担心「分红把我的本金分走了」。',
      '有科普账号在评论区解释分红前后净值会相应调整，但原博并未置顶，误解仍在扩散。',
    ],
    heat: 654,
    publishedAt: DAYS_AGO(7),
    time: '11:47',
    tags: ['微博', '分红', '误解'],
    demo: true,
  },
  {
    id: 's9',
    subject: 'company',
    subjectName: '易方达基金',
    subjectKey: '易方达基金',
    platform: '雪球',
    tone: 'positive',
    title: '蓝筹精选这轮调仓，机构味的持仓让散户安心',
    excerpt: '正向讨论集中在持仓透明度和长期业绩的稳定性。',
    body: [
      '帖子梳理了某蓝筹产品的季报调仓，认为其持仓与披露的投研框架一致，没有风格漂移。',
      '高赞评论把这点称为「机构味道」，认为对长期持有者更友好。',
    ],
    heat: 712,
    publishedAt: DAYS_AGO(9),
    time: '19:33',
    tags: ['雪球', '蓝筹', '易方达基金'],
    demo: true,
  },
  {
    id: 's10',
    subject: 'fund',
    subjectName: '易方达蓝筹精选混合',
    subjectKey: '005827',
    platform: '知乎',
    tone: 'neutral',
    title: '大蓝筹回撤期，定投的人反而更舒服',
    excerpt: '讨论把回撤重新定义成「收集筹码」，情绪平稳。',
    body: [
      '回答用定投的视角看回撤，认为波动被分批买入平滑掉了，反而比一次性建仓体验更好。',
      '有反对意见提醒：定投不解决标的基本面问题，只是摊薄成本。',
    ],
    heat: 433,
    publishedAt: DAYS_AGO(11),
    time: '08:12',
    tags: ['知乎', '定投', '蓝筹'],
    demo: true,
  },
  {
    id: 's11',
    subject: 'creator',
    subjectName: '老王养基',
    subjectKey: '2119000000000000208',
    platform: '小红书',
    tone: 'positive',
    title: '我把每月工资的三成定投指数，两年下来心态稳了',
    excerpt: '偏方法论的分享，评论区多是「抄作业」式提问。',
    body: [
      '博主分享了自己用工资定投宽基指数的两年记录，强调纪律比择时重要。',
      '评论区集中在「选哪只宽基」和「怎么管住手」两个问题。',
    ],
    heat: 1024,
    publishedAt: DAYS_AGO(13),
    time: '20:48',
    hot: true,
    tags: ['小红书', '定投', '指数'],
    demo: true,
  },
  {
    id: 's12',
    subject: 'fund',
    subjectName: '中欧医疗健康混合A',
    subjectKey: '003095',
    platform: '微博',
    tone: 'negative',
    title: '医疗主题套了两年，现在加还是割',
    excerpt: '情绪偏焦虑，多数人卡在「要不要止损」的决策上。',
    body: [
      '原博晒出两年亏损的账户，询问社区是该补仓摊薄还是直接止损。',
      '评论区分歧明显：一派认为医疗估值已低，一派认为景气度没反转前不抄底。',
    ],
    heat: 1588,
    publishedAt: DAYS_AGO(15),
    time: '14:26',
    hot: true,
    tags: ['微博', '医疗', '止损'],
    demo: true,
  },
  {
    id: 's13',
    subject: 'company',
    subjectName: '华夏基金',
    subjectKey: '华夏基金',
    platform: '知乎',
    tone: 'neutral',
    title: 'ETF 费率打到一折，对被动产品格局意味着什么',
    excerpt: '讨论聚焦费率竞争会不会进一步向头部集中。',
    body: [
      '回答从费率战切入，认为低费率会加速规模向头部 ETF 集中，小公司的被动业务更难做。',
      '有从业者评论补充：渠道端的比较会让费率差异被放大展示。',
    ],
    heat: 366,
    publishedAt: DAYS_AGO(18),
    time: '17:02',
    tags: ['知乎', 'ETF', '费率', '华夏基金'],
    demo: true,
  },
  {
    id: 's14',
    subject: 'creator',
    subjectName: '基民小李',
    subjectKey: '2119000000000000209',
    platform: '雪球',
    tone: 'negative',
    title: '被一个「稳赚」的组合坑了，提醒大家看回撤',
    excerpt: '以自身经历提醒别只看收益曲线，要把最大回撤纳入判断。',
    body: [
      '博主复盘了一个被宣传成「稳赚」的组合，实盘最大回撤远超市面描述。',
      '评论区有人建议：任何组合都要先看回撤和回撤持续时间，再看收益。',
    ],
    heat: 591,
    publishedAt: DAYS_AGO(21),
    time: '12:39',
    tags: ['雪球', '回撤', '风险'],
    demo: true,
  },
  {
    id: 's15',
    subject: 'fund',
    subjectName: '广发上海金 ETF 联接 C',
    subjectKey: '008987',
    platform: '小红书',
    tone: 'positive',
    title: '黄金相关产品讨论占比上升，正面集中在「拿得住」',
    excerpt: '一周内主动提及黄金的次数翻倍，多为持有体验讨论。',
    body: [
      '笔记汇总了近一周带「黄金」关键词的持仓分享，发现正面评价明显高于其他主题。',
      '作者判断：配置型资金占比高，使得该产品在波动中反而显得「拿得住」。',
    ],
    heat: 905,
    publishedAt: DAYS_AGO(24),
    time: '16:18',
    tags: ['小红书', '黄金', '持有体验'],
    demo: true,
  },
  {
    id: 's16',
    subject: 'creator',
    subjectName: '财经阿珍',
    subjectKey: '2119000000000000210',
    platform: '微博',
    tone: 'neutral',
    title: '费率改革进入第三阶段，普通人该关心什么',
    excerpt: '科普向内容，把费率改革翻译成持有人的实际影响。',
    body: [
      '博主用通俗语言解释了费率改革的三个阶段，重点讲第三阶段对持有成本的影响。',
      '评论区多是「原来如此」，属于低情绪、高信息量的内容。',
    ],
    heat: 274,
    publishedAt: DAYS_AGO(28),
    time: '09:05',
    tags: ['微博', '费率改革', '科普'],
    demo: true,
  },
]

export const TONE_LABEL: Record<SentimentTone, string> = {
  positive: '正面',
  neutral: '中性',
  negative: '负面',
}

export const SUBJECT_LABEL: Record<SentimentSubject, string> = {
  company: '基金公司',
  fund: '基金',
  creator: '达人',
}
