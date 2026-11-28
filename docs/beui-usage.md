# beUI 组件盘点与取舍

> 这个项目本来就是从 beUI 脚手架起的（`components/charts/*`、`motion/*`、`lib/hooks/*` 都来自它），
> 所以不存在「引入一套新设计系统」的问题，只有「哪些位置该换成 beUI 的现成实现」。

## 一、已经在用的 beUI 组件

| 组件 | 位置 | 用在哪 |
| --- | --- | --- |
| `sparkline` | `charts/sparkline` + `charts/xy/*` | 指标卡走势、产品行内 7 日、舆情事件传播 |
| `bump-chart` | `charts/bump-chart` | 名次变化 |
| `composition-chart` | `charts/composition-chart` | 持仓构成 |
| `status-bar` | `charts/status-bar` | 状态历史 |
| `number`（number-ticker） | `motion/number-ticker` | 所有金额滚动进位 |
| `tooltip` / `tooltip-surface` | `motion/*` | 卡片与图表的悬浮说明 |
| **`treemap`** | `charts/treemap`（本轮新增） | 市场行情·赛道构成 |

自研、非 beUI 的图表：`flow-chart`、`daily-flow-chart`、`nav-chart`、`drawdown-chart`、`perf-compare-chart`、
`creator-flow-chart`、`creator-nav-chart`、`rank-heatmap`、`day-heatmap`（前七个是 ECharts / lightweight-charts，
后两个是手写 SVG）。这几个不建议动——ECharts 在净值曲线这种长序列上比 SVG 方案省心。

## 二、本轮新增：treemap 用在市场行情

市场行情原来是「一个指标条 + 一张表」，单薄。加了赛道构成 treemap 之后：

- 面积 = 该赛道收录基金数，一眼看出「哪些赛道我们看得多、哪些只有一两只」
- hover 有 tooltip（本司几只 / 同业几只），底下一行图例
- 覆盖 `SCOPES` 筛选：切到「本司空缺」时，treemap 只剩没有产品覆盖的赛道

**踩到的坑**：beUI 给的 `TREEMAP_COLORS` 和我们的品牌 `SERIES` 里都有 `#9abceb`、`#7aa6ec` 这类浅色，
配白字只有 2.5:1，密集小字会糊。所以另建了 8 个深色调 `TM_COLORS` 专供 treemap，白字对比都在 4.5:1 以上。

## 三、建议接入（按价值排序）

| 组件 | 放哪 | 为什么值 |
| --- | --- | --- |
| `returns-calendar` | 基金详情·档案 | 现在是「区间排名 10 格热力」，缺一张真正的月度收益日历。用日净值聚合出月度收益即可，比现有表格直观得多 |
| `heat-calendar` | 经营概览·日环比 | 现在的 `day-heatmap` 是手写格子，没有真正的日历骨架（周对齐、周内分隔）。换 beUI 的实现能顺带解决「跨月不连续」的视觉问题 |
| `bar-chart` | 渠道监控·渠道分析 | 渠道 × 榜单矩阵现在是纯数字表，改成横向条形能立刻看出「哪个渠道本司几乎为零」 |
| `sankey-chart` | 基金详情·运营动态 | 达人 → 基金的资金流向，比「最近加减仓」列表更能说明「钱从哪来、去哪」 |
| `line-chart` | 舆情·事件详情 | 事件的多平台传播曲线（多序列 + 十字准星），比现在的 sparkline 更能看出扩散节奏 |
| `animated-badge` | 全站 | 「示例 / 未采集 / 待确认」现在的样式各写各的，统一成一个带动画的状态徽标 |

## 四、不建议接

| 组件 | 原因 |
| --- | --- |
| `table`（虚拟化） | 我们的表格最多几十行，虚拟化带来的复杂度换不来收益；现有 TanStack Table 已经够 |
| `tabs` | 5 个页面各自有 tab 实现，统一成 beUI tabs 收益是动效，但改动面横跨全部列表页，风险大于收益 |
| `candlestick-chart` | 没有 OHLC 数据，基金只有每日净值，硬套会误导 |
| `funnel-chart` | 需要「曝光 → 点击 → 转化」的投放链路，现在没有回传数据 |
| `multi-select` / `combobox` | 现有 Popover 多选（横向对比）已够用，换组件只增加依赖 |

## 五、接一个新组件的最小步骤

beUI 组件之间共享一批底层文件（`lib/utils`、`lib/ease`、`lib/i18n`、`lib/hooks/*`、`motion/tooltip*`），
这些本项目都已经有了。所以只需要补齐组件自身的文件：

```bash
# 1. 拉组件定义
#    mcp: get_component(slug) → 返回 files[] 与 dependencies[]
# 2. 只写 files[] 里本项目不存在的路径（注意统一加 src/ 前缀）
# 3. 确保 tsconfig 的 @/* 别名能解析，构建一次看类型
pnpm build
```

本轮 treemap 实际只新增了 9 个文件：`charts/treemap.tsx`、`charts/treemap/{context,legend,messages,model,plot,tooltip,tile}`、
`lib/hooks/use-row-cursor.ts`。其余 20 个文件全部命中已存在的实现。
