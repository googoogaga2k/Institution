const report = 'https://www.yhfund.com.cn/plat_files/upload/png_upload/20250630/202506301751254476272.pdf'
const amac = 'https://www.amac.org.cn/xwfb/hydt/202601/t20260106_27191.html'

const projects = {
  bonds: {
    title: '11 张图，了解债券基金（风险篇）', brand: '银华基金', format: '投教图文', date: '2024.05',
    approach: '把债券基金的风险拆成 11 张图，供读者按页阅读。银华在年度报告中附上了这篇作品的发布截图。',
    outcome: '该篇截图记录了 9,889 次阅读、56 个赞。', publisher: '银华基金年度可持续发展报告 · 第 19–20 页', url: report,
  },
  index: {
    title: '25 张图，了解指数基金（基础篇）', brand: '银华基金', format: '产品科普', date: '2024.07',
    approach: '围绕指数基金的基础知识制作连载图文。报告保留了发布页面，可对照标题、封面和实际阅读记录。',
    outcome: '该篇截图记录了 5,436 次阅读、50 个赞。', publisher: '银华基金年度可持续发展报告 · 第 19–20 页', url: report,
  },
  retirement: {
    title: '老友记', brand: '富国基金', format: '系列视频', date: '2026.01 披露',
    approach: '用七期短片分别回答养老金退税、操作流程、选基和 Y 份额等问题。',
    outcome: '系列合计观看 2 万人次，点赞与转发合计超过 4,000 次。', publisher: '中国证券投资基金业协会', url: amac,
  },
  guide: {
    title: '个人养老投资“滚雪球”指南', brand: '富国基金', format: '系列图文', date: '2026.01 披露',
    approach: '用图表解释 Y 份额配置，从资产配置、投资纪律和风险收益三个角度回答养老规划问题。原文附有作品图。',
    outcome: '', publisher: '中国证券投资基金业协会', url: amac,
  },
  launch: {
    title: '心动的投资', brand: '上投摩根基金 × 中信证券', format: '新发传播', date: '2022.08',
    approach: '将新基解读短片、基金经理直播和人物海报编成一套发布物料。项目页按形式展示原稿，再复盘各渠道的传播。',
    outcome: '据项目方披露，首播当晚全网观看超过 200 万人次。', publisher: '数英 · 应财智云项目复盘', url: 'https://www.digitaling.com/projects/225651.html',
  },
  fof: {
    title: '稳到恰到好处', brand: '民生加银基金', format: '产品广告片', date: '2021.10',
    approach: '围绕 FOF 产品设计四组人物故事，分别面向家庭、老年人、年轻人和职场人，结合银行网点及朋友圈投放。',
    outcome: '', publisher: '数英 · 星润项目复盘', url: 'https://www.digitaling.com/projects/215725.html',
  },
}
const related: Record<string, (keyof typeof projects)[]> = {
  'holder-notes': ['bonds', 'guide'], 'performance-review': ['index', 'guide'],
  'product-design': ['index', 'fof'], 'market-video': ['launch', 'retirement'],
  'studio-video': ['retirement', 'launch'], 'editorial-notes': ['guide', 'bonds'],
  'investor-education': ['bonds', 'retirement'], 'launch-materials': ['launch', 'fof'],
}

export function ServiceIndustryCases({ serviceId }: { serviceId: string }) {
  const matches = related[serviceId]
  if (!matches) return null
  return <section aria-labelledby="industry-cases" className="mx-auto w-full max-w-6xl border-t border-border pt-6 pb-10">
    <h2 id="industry-cases" className="text-xl font-semibold">行业公开案例</h2>
    <ul className="mt-5 grid gap-6 sm:grid-cols-2 sm:gap-10">
      {matches.map(id => {
        const project = projects[id]
        return <li key={id} className="min-w-0">
          <p className="text-xs text-muted-foreground">{project.brand} · {project.format} · {project.date}</p>
          <h3 className="mt-2 text-lg font-semibold">{project.title}</h3>
          <p className="mt-2 max-w-prose text-sm leading-6">{project.approach}</p>
          {project.outcome && <p className="mt-2 text-sm leading-6">{project.outcome}</p>}
          <a href={project.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs underline underline-offset-4">
            {project.publisher} ↗
          </a>
        </li>
      })}
    </ul>
  </section>
}
