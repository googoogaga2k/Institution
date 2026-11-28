# 机构端 PC · 市场行情接口规划

> 目标：把 `/market` 页面从示例数据切换到真实接口，先定契约，再按契约实现。
> 后端代码：`lktc-backend/lktc-modules/lktc-business/.../portal/pc/market/`；
> 前端取数：`lktc-institution-pc/src/lib/market-api.ts`。

---

## 一、模块划分

机构端（PC / H5 共用一套登录态）单独占一个 URL 边界 `/portal/pc/**`，与后台 `/business/**`
（`sys_user` + 权限码）互不相通：外部客户拿到的 token 进不了后台，后台 token 也调不了机构端接口。

| 层 | 包 / 目录 | 职责 |
| --- | --- | --- |
| 认证面 | `portal.pc.PortalPcAuthController` | 登录、会话复核、登出（复用 `PortalAuthService`） |
| 行情面 | `portal.pc.market.controller.PortalMarketController` | 7 个只读接口 + 1 个刷新动作 |
| 行情服务 | `portal.pc.market.service.*` | 组装业务语义，不写 SQL 片段 |
| 行情模型 | `portal.pc.market.vo.PortalMarketVos` | 全部响应 record，字段即契约 |
| 基金侧查询 | `portal.pc.market.mapper.PortalMarketLinkMapper` | 基金名录、客户简称 → 公司名、区间排名 |
| 复用 | `business.market.*` | 行情源、板块双口径、热点分、快讯入库、交易时钟，一律复用 |

**为什么新建 service 而不是改 `MarketController`**：后台那套按「数据表 / 数据源」切接口，
机构端按「页面一次取数动作」切接口（概览一屏、板块榜、板块详情…）。
两者服务对象不同（内部运营 vs 外部客户），混在一个 controller 里会出现
「给客户开的接口顺带暴露了内部聚类/名录同步动作」的问题。

---

## 二、命名与通用约定

| 约定 | 规则 |
| --- | --- |
| URL | `/portal/pc/market/{资源}`，资源用复数（`sectors`、`themes`、`news`、`tracks`） |
| 方法 | 只读一律 `GET`；唯一的状态变更动作（刷新）用 `POST /refresh` |
| 参数 | 扁平查询参数，驼峰（`pageNum`、`pageSize`）；枚举用小写短词（`industry`/`concept`） |
| 响应 | 对象走 `R<T>`：`{ code, msg, data }`；分页走框架的 `TableDataInfo`：`{ total, rows, code, msg }` |
| 金额 | **一律元**，前端除以 1e8 显示「亿」。后端不做单位换算，避免二次换算漂移 |
| 比率 | 百分数（`0.62` = 0.62%），不带 `%` 字符 |
| 缺失 | 拿不到就 `null`，**不返回 0**；前端渲染「—」 |
| 时间 | `publishedAt` / `tradeDate` 用 `YYYY-MM-DD`；`asOf` / `tradeTime` 用 `YYYY-MM-DD HH:mm`（北京时间） |
| 主键 | 全部字符串下发（bigint 转 string，避免 JS 精度丢失） |
| 口径 | 每个响应带 `caliber` / `metricNote` / `basis` / `notes` 之一，说明这批数怎么算的 |

### 错误码

沿用框架既有能力，不新增错误码体系：

| code | 触发 | 前端处理 |
| --- | --- | --- |
| 200 | 正常 | 取 `data`（无 `data` 时取整个信封 = 分页结构） |
| 400 | 参数校验失败（`@Validated` / 类型不匹配） | 原样展示 `msg` |
| 401 | 未登录 / token 失效 / 账号停用（`NotLoginException`） | 清会话、跳 `/sign-in` |
| 403 | 越权（机构端目前不设权限码，保留给后续按角色收口） | 展示 `msg` |
| 404 | 板块 / 资讯不存在 | 展示 `msg`，不重试 |
| 500 | 业务异常（`ServiceException`）或未知异常 | 表格内错误态 + 重试按钮 |

> 分页参数沿用 `PageQuery` 的语义（`pageNum` 从 1 开始、`pageSize` 有上限），
> 但机构端接口只对资讯开放分页：板块 48 / 概念 181 / 热点 20 条都是整表下发，
> 前端排序筛选不需要翻页，多一层分页反而让「排序」变成跨页排序。

---

## 三、接口清单

| # | 接口 | 入参 | 出参要点 | 页面位置 |
| --- | --- | --- | --- | --- |
| 1 | `GET /portal/pc/market/overview` | `fresh` | 5 个指数（含近 20 日收盘序列）、涨跌分布、成交额、主力净额、`notes` | 市场概览 |
| 2 | `GET /portal/pc/market/sectors` | `type`、`keyword`、`sort`、`order` | 板块榜（多周期、双资金口径、涨跌家数、关联基金） | 行业板块 |
| 3 | `GET /portal/pc/market/sectors/{code}` | `type` | 单板块详情 + 关联基金口径 + 关联资讯 | 行业板块·行展开 |
| 4 | `GET /portal/pc/market/themes` | `limit` | 热点榜（热度分、驱动资讯、关联基金） | 主题热点 |
| 5 | `GET /portal/pc/market/news` | `keyword`、`tag`、`span`、`sentiment`、`pageNum`、`pageSize` | `TableDataInfo<NewsRow>` | 财经资讯 |
| 6 | `GET /portal/pc/market/news/tags` | `days` | 标签 + 条数 | 财经资讯·筛选 |
| 7 | `GET /portal/pc/market/news/{id}` | — | 正文段落、关联基金、正文缺失说明 | 财经资讯·正文 |
| 8 | `GET /portal/pc/market/tracks` | `scope=all\|our\|empty` | 赛道聚合（收录 / 本司 / 同业 / 近 1 年平均 / 最好排名） | 基金赛道 |
| 9 | `GET /portal/pc/market/status` | — | 各数据块最后更新时间、是否过期、是否在同步 | 顶栏「更新于」 |
| 10 | `POST /portal/pc/market/refresh` | `block=quotes\|news\|hotspots\|all` | 刷新后的状态 | 刷新按钮 |

### 1. 概览

```
indices[]  code / name / close / changePct / change / amountYuan / trend[≤20] / quoteTime
breadth    total / up / down / flat / limitUp / limitDown / upRatio      （可为 null）
flow       turnoverYuan / mainNetYuan / caliber
notes[]    「北向资金：交易所已停止披露实时净流入」「两融余额：未接入数据源」等
```

口径：
- 成交额 = 上证指数（`000001.SH`）+ 深证综指（`399106.SZ`）。用**综指**而不是成指，成指只有 500 只成分股。
- 主力净额 = 行业板块「超大单 + 大单」合计（腾讯口径），只到行业，不与个股逐笔主力混用。
- 涨跌分布 = 全市场名录 + 批量行情本地统计（`MarketUniverseService`），涨/跌/平/涨跌停都是算出来的。
- 北向、两融**没有可信来源**，所以不下发字段，只在 `notes` 里说明；页面也不留占位格。

### 2–3. 板块

`sectors` 返回整表（行业 48 / 概念 181），`sort` 支持 `pct|mainInflow|netInflow|turnover|amount`。

每条板块：

```
code / name / type
pct / amountYuan
netInflowYuan      全部资金净流入（新浪口径）
mainInflowYuan     主力净流入（腾讯口径，超大单+大单）
mainInflow5dYuan / mainInflow20dYuan
turnover / upCount / totalCount
leaderName / leaderCode / leaderPct
periods{d0,d5,d10,d20,d60,w52,ytd}   不支持多周期的源返回 null
relatedFunds[] / relatedFundCount
```

**两套资金口径并列不合并**：主力（腾讯）与全部资金（新浪）回答的是两个问题，
同一天一个流入一个流出是正常的（钱在传导）。不可相加、不可互相替代、不可跨源排名。

**关联基金按名称匹配**（`relatedFundBasis` 会随响应下发）：库里没有「板块 ↔ 基金」映射表，
`lktc_fund_holding` 只有个别基金的十大重仓，用它做穿透会得出「半导体只有 1 只基金」的假结论。
指数基金与主题基金的名称本身写着跟踪标的（「国证半导体芯片 ETF 联接 A」），
按名称匹配既真实又可核对。排序规则：本司产品优先 → 规模降序。

### 4. 主题热点

热度分及其六个因子由后台 `MarketHotspotService` 算好落库（新闻增速 25% / 来源广度 20% /
行情强度 20% / 关联公司 15% / 持续时长 10% / 情绪强度 10%），机构端只读不重算。
`changePct` 优先取落库时的板块涨跌，为空时按同名行业板块补；`driver` 是该主题近 7 天最近一条资讯。

### 5–7. 资讯

数据来自 `lktc_mkt_news`（东财快讯 + 巨潮公告，采集链路已入库），本层只做筛选与关联。
标签来自入库时打好的 `industries`，不另建人工标签——两套标签一定会对不上。
正文在 `content`，按段落切好下发；没有正文时给「来源仅提供摘要」的说明，**不编造正文**。

### 8. 基金赛道

按**已收录基金**（`lktc_fund_master`，约 2.6 万只）按行业名称聚合，不是全市场统计：

```
theme / total / our / peers / avgReturn1y / bestRankNo / bestRankCount / sampleFunds[]
```

`avgReturn1y` 与最好排名只对已采集区间排名（`lktc_fund_return_rank`）的基金有值，其余 `null`。
「本司」由登录客户自动解析：客户简称 + 「基金」→ `lktc_fund_master.company_name`（`PortalMarketScope`），
换账号自动切公司，不写死公司名。

---

## 四、前端对应关系

| 页面区块 | hook | 文件 |
| --- | --- | --- |
| 市场概览 | `useMarketOverview` | `src/routes/market-overview.tsx` → `MarketSnapshot` |
| 行业板块 | `useSectorBoard` | 同上 → `SectorBoard` |
| 板块详情（行展开） | `useSectorDetail` | 同上 → `SectorDetailPanel` |
| 主题热点 | `useThemes` | 同上 → `ThemeBoard` |
| 财经资讯 | `useMarketNews`（无限查询）+ `useNewsTags` | 同上 → `NewsBoard` |
| 资讯正文（行展开） | `useNewsDetail` | 同上 → `NewsRow` |
| 基金赛道 | `useTracks` | 同上 → `FundTrack` |
| 刷新 | `useRefreshMarket` | 同上 → 页头按钮 |

三态约定（页面不出现白屏）：
- **加载**：表格内部骨架行（列数与真实表一致，不跳版）；
- **空**：`EmptyState`，分「没有匹配 / 还没采集」，文案说清是哪种；
- **失败**：表格内错误态 + 重试按钮，`msg` 直接显示。

筛选状态全部进 URL（`view` / `scope` / `q` / `newsTag` / `newsSpan` / `sectorType` / `sectorSort` / `sectorDir`），
默认值不占查询串，链接可分享可回退。

---

## 五、本轮不做什么

| 不做 | 原因 |
| --- | --- |
| 指数历史走势图（分时 / 5 日 / 1 月 / 3 月 / 1 年） | 页面现在只有行内迷你线；接 K 线需要新的图表区块，属于版面改动，不在「不动结构」的范围内 |
| 自定义列 / 列拖拽 / 表头右键菜单 | 需要 `ColumnManager` 组件与列持久化，计划里排在筛选条之后 |
| 资金五档（超大 / 大 / 中 / 小单）拆解 | 腾讯只给主力合计，新浪给全资金合计，五档拆解没有可信源，硬做就是编数 |
| 板块 → 基金净值曲线联动 | 需要「板块成分股 → 持仓穿透」，当前持仓只覆盖个别基金 |
| 机会信号（波段 / 趋势 / 反转 / 抄底） | 小倍养基信号尚未接入采集，属第二阶段 |
| 上市公司公告独立视图 | 公告已在 `lktc_mkt_news` 里（`channel=announce`），单开一页会与资讯重复；后续以「公告」标签页加入 |
