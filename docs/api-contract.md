# 机构端接口契约（以 mock 为准）

> `src/mocks/*.json` 是从**页面实际消费的数据**导出的接口响应样本，字段名与层级就是 BFF 该返回的结构。
> 后端按此实现即可，前端切换时只改 adapter，页面组件不动。

## 一、怎么重新生成

数据层（`src/data/*`）改了以后不要手改 JSON，重跑一遍：

```bash
# 1. 开发服务器要在跑（端口 5199）
cd lktc-institution-pc && pnpm dev
# 2. 导出（脚本在 lktc-walk 工作区）
node /Users/lumos/.workbuddy/binaries/node/workspace/lktc-walk/dump-mocks.mjs
```

生成器本体：`src/mocks/dump.ts` → `buildMocks()`。
开发模式下挂在 `window.__buildMocks`，生产构建里整段被 `import.meta.env.DEV` 摇掉，不进包。

## 二、通用约定

| 约定 | 说明 |
| --- | --- |
| 金额单位 | **元**（不是万元），前端负责格式化成「万 / 亿」 |
| 日期 | `YYYY-MM-DD`；需要时刻的字段单独给 `observedAt`（ISO 8601 带时区） |
| 主键 | 全部字符串下发（bigint 直接转 string，避免 JS 精度丢失） |
| 待确认 | `pending: true` 的操作**不计入任何合计、人数、趋势、净流入** |
| 未采集 | 字段为 `null`，**不要返回 0**，前端据此渲染「未采集 / 未观察」 |
| 示例数据 | 带 `source: 'peer'` 或 `demo: true` 的条目是示例，前端要显示标记 |

## 三、接口清单

| # | 接口 | 参数 | 样本文件 | 消费页面 |
| --- | --- | --- | --- | --- |
| 1 | `GET /api/institution/meta` | — | `meta.json` | 全局（锚点日期、本司产品清单） |
| 2 | `GET /api/institution/overview` | `span=7\|30\|90` | `overview.json` | 经营概览 |
| 3 | `GET /api/institution/products` | `span, onlyWatched, onlyMoved, sort` | `products.json` | 我的产品 |
| 4 | `GET /api/institution/favorites` | `kind=fund\|creator\|company` | `favorites.json` | 我的收藏（三组 tab）· 产品页右栏 |
| 5 | `GET /api/institution/market/sectors` | `scope=all\|our\|empty` | `market.json` | 市场行情 |
| 6 | `GET /api/institution/peers/rank` | `basis, theme, company, vs` | `peers-rank.json` | 同业排名 |
| 7 | `GET /api/institution/peers/directory` | `dir=funds\|companies, q, owner, category` | `peers-directory.json` | 全部基金 |
| 8 | `GET /api/institution/peers/matrix` | `codes=a,b,c` | `peers-matrix.json` | 横向对比 |
| 9 | `GET /api/institution/channels/board` | `channel, board, date, fund` | `channels-board.json` | 渠道榜单 / 基金详情渠道区块 |
| 10 | `GET /api/institution/channels/analysis` | `date` | `channels-analysis.json` | 渠道分析 |
| 11 | `GET /api/institution/sentiment` | `scope=company\|fund\|creator\|event` | `sentiment.json` | 舆情监测（占位） |
| 12 | `GET /api/institution/creators` | `view, platform, owner, day, level, q` | `creators.json` | 达人列表 |
| 13 | `GET /api/institution/creators/feed` | `span, type=all\|ops\|posts, platform, owner` | `creators-feed.json` | 博主动态 |
| 14 | `GET /api/institution/creators/{id}` | `product` | `creator-detail.json` | 达人详情 |
| 15 | `GET /api/institution/funds/{code}/ops` | `span` | `fund-{code}-ops.json` | 基金详情·运营动态 |
| 16 | `GET /api/institution/funds/{code}/dossier` | — | `fund-{code}-dossier.json` | 基金详情·档案 |
| 17 | `GET /api/institution/companies/{owner}` | — | `company-广发基金.json` | 基金公司页 |
| 18 | `GET /api/institution/meta/freshness` | — | `freshness.json` | 顶栏数据新鲜度 |
| 19 | `GET /api/institution/market/indices` | — | `market-indices.json` | 市场行情·市场概览（示例） |
| 20 | `GET /api/institution/market/sector-quotes` | `sort=changePct\|netFlowYi` | `market-sectors.json` | 市场行情·行业板块（示例） |
| 21 | `GET /api/institution/market/themes` | — | `market-themes.json` | 市场行情·主题热点（示例） |
| 22 | `GET /api/institution/market/news` | `q, tag, span=7\|30` | `market-news.json` | 市场行情·财经资讯（示例） |
| 23 | `GET /api/institution/market/news/{id}` | — | `market-news.json` 内 `body[]` | 资讯正文展开（示例） |
| 24 | `GET /api/institution/content/exposure` | `kind=fund\|company` | `content-exposure.json` | 基金详情 / 公司详情的内容传播（示例） |
| 25 | `GET /api/institution/sentiment/analysis` | `span, scope` | `sentiment-analysis.json` | 舆情监测·舆情分析（示例） |
| 26 | `POST /api/institution/favorites` | `{kind,id,name,sub}` | — | 收藏写入（当前前端用 localStorage） |

> 19–25 全部是**示例数据的契约**：结构、字段名、筛选参数先定下来，等 P2-5 / P1-4 / P0-2 / P1-3 采集落地后换真值。
> 前端在界面上一律带「示例」标记，后端实现时不要把示例数字当成口径来源。

## 四、每个响应里最有信息量的字段

### `overview.json`（经营概览）
```
anchorDate / compareDate / span
totals{buy,sell,net}                     今日已确认加减仓合计（元）
holders                                  跨产品去重后的持仓达人数
funds[]                                  ← 「本司变化」表
  .today{buyPeople,buyAmount,sellPeople,sellAmount}
  .yesterday{buyPeople,buyAmount}        用来算「比昨天多几个人」
  .holders                               该基金持仓达人数，null = 未观察
dailyFlow[{date,net}]                    ← 「每日净买入」图 + 「日环比」热力格
channelChanges[]                         ← 「本司渠道变化」表（P0-1 采集就绪后才有真数据）
pulse{creators,buyCount,sellCount,net}   右栏「已覆盖基金的达人动向」
consensus[]                              右栏「同业今日买入」
```

### `products.json`（我的产品）
```
rows[].stats{holders,holdingsValue,netInflow,pending,posts}
rows[].today{buyAmount,buyPeople,sellAmount,sellPeople}
rows[].flow7[{date,net}]                 行内 7 日 spark
rows[].channelChanges[]                  行内「渠道变化」列
rows[].shares[]                          A/C 份额，前端按份额合并计算
```

### `channels-analysis.json`（渠道分析）
```
matrix[].cells[]                         ← 「渠道 × 榜单」矩阵
  {board,total,our,bestRank,ourNew,ourDropped}
```
`total` 是该榜单当天在榜总数，`our` 是本司在榜数；两者都来自同一份快照，不要分开取。

### `peers-matrix.json`（横向对比）
每个基金一条记录，包含 `aumYuan / return1y / rankNo / rankCount / holders / net30 / reads`，
`holders / net30 / reads` 为 `null` 表示该基金没有达人视角采集——前端据此显示「未观察 / 未采集」。

### `fund-{code}-ops.json`（运营动态）
```
series[{date,net}]                       30 天逐日净申购，未观察到操作为 0
recent[]                                 最近 20 笔已确认操作
holdings[]                               持仓达人与持有收益
channelChanges[]                         该基金的渠道进出
posts[]                                  该基金相关内容（现阶段多为空）
coverage{channel,batches,latest,example} 这块数据来自哪、几次采集、最新到哪天
```

### `freshness.json`（顶栏）
```
dimensions[].connected                   false 表示该维度根本没接入，前端显示「未接入」而不是日期
```

### `favorites.json` / `market-*.json` / `content-exposure.json`（本轮新增）
```
favorites: { rows: [{ kind, id, name, sub, addedAt }] }   kind=fund|creator|company
market-indices: { indices: [{code,name,close,changePct,turnoverYi,trend[]}], flow: {totalYi,northNetYi,mainNetInYi,...} }
market-sectors: { rows: [{name,changePct,netFlowYi,turnoverYi,leadingStock,related[]}] }
market-themes:  { rows: [{name,heat,changePct,policy,related[]}] }
market-news:    { rows: [{id,title,source,publishedAt,tags[],related[],body[]}] }
content-exposure: { funds: [{fundCode,posts,views,reads,interactions,trend[]}],
                    companies: [{owner,posts,views,interactions,platforms[],topCreators[]}] }
sentiment-analysis: { scope, tone{positive,neutral,negative}, keywords[], positives[], negatives[], risks[], conclusion }
```
所有金额仍是元；`changePct` / `netFlowYi` 中正数为涨 / 净流入，前端按中国习惯红涨绿跌渲染。
`demo: true` 必须随每条下发，前端据此显示「示例」。

## 五、后端实现时最容易踩的三处

1. **不要把 pending 算进任何合计**。样本里 `recent[]` 只含已确认操作，`pending` 单独给数量。
2. **日期口径要能倒推**。「页面观察时刻」与「数据归属日期」是两个字段，榜单快照必须给 `observedAt`（精确到分钟）。
3. **null 不等于 0**。「未采集」和「今天没人买」在业务上是两件事，前者返回 `null`，后者返回 `0`。
