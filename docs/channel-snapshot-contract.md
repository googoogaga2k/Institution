# 渠道快照采集契约（榜单 / 展位）

> 目的：让「今天第 4、昨天第 6、新上榜、连续在榜 5 天、这个展位在推谁」这些页面上的说法，都能倒回到一条原始记录。
> 现状：页面上的榜单与展位数据由前端 `src/data/industry.ts` 生成（`boardSnapshot` / `placements`），库里没有对应表，**对外不能讲**。本文定义采集侧需要落的数据。

## 一、必须先新增采集能力

现有 `lktc_collect_capability` 只有四条，都不覆盖渠道榜单与展位：

| capability | driver | 覆盖内容 |
| --- | --- | --- |
| kol-performance | `mobile.ant_wealth.kol` | 达人持仓 / 足迹 / 收益 |
| kol-performance | `mobile.jd_finance.kol` | 京东基金与黄金持仓、黄金流水 |
| fund-detail | `mobile.ant_wealth.fund` | 基金档案、净值、排名 |
| mention | `mobile.xiaohongshu.mention` | 小红书关键词笔记（不按达人） |

需要新增一条能力（建议命名 `channel-board`，driver 形如 `mobile.ant_wealth.board`），负责打开渠道的榜单页与首页、按固定视口读屏，产出下面两张表的数据。

## 二、表一：渠道榜单快照 `lktc_channel_board_snapshot`

**一行 = 某个渠道的某个榜单，在某个观察时刻，某只基金的名次。**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | bigint pk | 是 | 自增 |
| `channel_id` | int | 是 | 与现有 `lktc_kol_trade.channel_id` 同编码（20 蚂蚁财富 / 9 京东金融 …） |
| `channel_name` | varchar(32) | 是 | 采集现场读到的渠道名，便于核对编码是否错 |
| `board_code` | varchar(32) | 是 | 榜单稳定标识，如 `hot` / `add` / `reduce` / `hold` |
| `board_name` | varchar(32) | 是 | 现场读到的榜单名（热搜榜 / 加仓榜 / 减仓榜 / 持有榜） |
| `observed_at` | datetime(3) | 是 | **观察时刻，精确到分钟**；不是采集任务开始时间，是页面被读到的那一刻 |
| `stat_date` | date | 是 | `observed_at` 的日期，便于按天聚合 |
| `rank_no` | smallint | 是 | 名次，从 1 开始；页面有「1、2、3」即按页面顺序，不推算 |
| `fund_code` | varchar(6) | 是 | 统一份额代码（与 `lktc_kol_trade.fund_code` 同口径） |
| `fund_name` | varchar(64) | 是 | 现场名称原样 |
| `company_name` | varchar(64) | 否 | 现场能读到公司就读，读不到留空（不要用基金库反查后写死，否则「现场观察」这条就假了） |
| `metric_text` | varchar(64) | 否 | 榜单上跟排名一起显示的数值原文（如「近一周 +12.35%」「3.2 万人加仓」） |
| `metric_value` | decimal(20,4) | 否 | 上者解析后的数值，无法解析就留空 |
| `dedupe_hash` | char(32) | 是 | `md5(channel_id|board_code|observed_at|fund_code)`，唯一索引，重复采集只留一条 |
| `collect_record_id` | bigint | 否 | 关联 `lktc_kol_collect_record`，出问题时能追到那一次任务的原始报文 |
| `raw_text` | text | 否 | 整行读屏原文，便于解析错了能回放 |

索引建议：
- `unique key uk_snapshot (dedupe_hash)`
- `key idx_board_time (channel_id, board_code, observed_at)`
- `key idx_fund_time (fund_code, observed_at)`

## 三、表二：渠道展位快照 `lktc_channel_shelf_snapshot`

**一行 = 某个渠道的某个展位，在某个观察时刻，展示的标题与它承接的产品。**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | bigint pk | 是 | 自增 |
| `channel_id` / `channel_name` | int / varchar(32) | 是 | 同上 |
| `slot_code` | varchar(32) | 是 | 展位稳定标识，如 `home_focus` / `finance_top` / `fund_list_1` / `search_card` / `board_footer` |
| `slot_name` | varchar(48) | 是 | 现场位置描述（首页焦点图 / 理财频道首屏 …） |
| `observed_at` | datetime(3) | 是 | 观察时刻 |
| `stat_date` | date | 是 | 同上 |
| `title` | varchar(128) | 是 | 展位标题原文 |
| `subtitle` | varchar(128) | 否 | 副标题 / 卖点原文 |
| `product_codes` | json / varchar(256) | 是 | 承接的产品代码数组，**保持页面上的顺序**（`["000216","017811"]`） |
| `landing_url` | varchar(512) | 否 | 承接页链接或页面判定的目标 |
| `dedupe_hash` | char(32) | 是 | `md5(channel_id|slot_code|observed_at|title|product_codes)` |
| `collect_record_id` | bigint | 否 | 同上 |
| `raw_text` | text | 否 | 整块读屏原文 |

索引：`unique key uk_shelf (dedupe_hash)`、`key idx_slot_time (channel_id, slot_code, observed_at)`。

## 四、采集频率

| 对象 | 频率 | 理由 |
| --- | --- | --- |
| 榜单 | **每 2 小时一轮**，每天 12 轮；另在 09:30 / 13:30 / 20:00 各加一轮 | 榜单在开盘、午间、夜盘前后最容易换人；一天一轮只能说「昨天/今天」，说不了「今天上午刚上榜」 |
| 展位 | **每天 3 轮**（09:00 / 14:00 / 20:00） | 展位是运营位，换得比榜单慢，但换一次影响大 |

- 一轮 = 该渠道**所有榜单 × 所有展位**跑完，`observed_at` 取每一页真正被读到的时刻，不要统一写任务开始时间。
- 采集失败只记 `lktc_kol_collect_record`，**不要补零、不要沿用上一轮数据**：页面必须能看出「这一轮没采到」，所以缺轮次就是缺，不做插值。

## 五、去重与幂等

1. 唯一键用 `dedupe_hash`，同一个 `(渠道, 榜单, 观察时刻, 基金)` 只允许一行；重复采集走 `insert … on duplicate key update raw_text`（只更新原文，不改名次）。
2. 同一轮里同一基金出现两次（页面重复渲染）时，保留 `rank_no` 较小的一条，另一条记 `raw_text` 但 `rank_no` 置空不进快照。
3. 份额代码解析：页面若显示的是 A/C 名称而非代码，先走 `lktc_kol_holding_alias` 同款别名表，仍解析不出就写 `fund_code = null` 并保留 `fund_name`，**禁止用模糊匹配硬塞**。

## 六、页面需要什么就算什么（验收口径）

采到上面两张表后，页面这些说法才成立：

| 页面说法 | 需要的计算 | 依赖字段 |
| --- | --- | --- |
| 今天第 4，昨天第 6 | 同一 `(channel, board)` 取 `stat_date` 最后一条与前一天最后一条 | `observed_at`, `rank_no` |
| 新上榜 / 掉榜 | 昨天有、今天没有（或反之） | 同上 |
| 连续在榜 5 天 | 从最近一轮往前，每个 `stat_date` 都有记录则 +1，断一天即停 | `stat_date` |
| 名次轨迹（30 天折线） | 每个观察时点一个点，掉出前十就断线 | `observed_at`, `rank_no` |
| 展位在推谁 | 该展位最近一条的 `product_codes` 顺序 | `product_codes`, `observed_at` |
| 本司占了几个榜位 | 某渠道所有榜单里 `company_name` 或基金属于本司的条数 | `fund_code`, `company_name` |

**判断标准只有一条**：页面上每个数字，都能用 `(渠道, 榜单, 观察时刻, 基金)` 这四个维度找到那一行原始记录。找不到就是还没采。

## 七、与现有表的边界

- 本契约只解决「渠道把谁摆在哪个位置」，不解决达人与内容：达人操作来自 `lktc_kol_trade`，持仓来自 `lktc_kol_holding`，内容目前只有小红书关键词监测（`mention`）。
- 京东黄金流水（`lktc_kol_gold_trade` 6 条）、京东持仓（`lktc_kol_gold_holding` 2 条）量太小，榜单侧暂不覆盖。
- 基金档案与净值已由 `fund-detail` 能力覆盖（`lktc_fund_master` / `lktc_mkt_fund_nav`），不在本契约范围。
