/**
 * Mock 数据导出：把每个页面真正消费的数据，按**接口响应**的形状抽出来。
 *
 * 目的不是给前端造假数据（页面本来就有数据），而是给后端一份可对照的契约：
 * 每个 JSON 对应一个接口、一段筛选参数，字段名和层级就是 BFF 该返回的结构。
 *
 * 生成方式：开发模式下由 scripts/dump-mocks.mjs 调 buildMocks()，写出 src/mocks/*.json。
 * 数据改了重新跑一遍即可，不手写、不维护第二份。
 */
import { fundCoverage, allCreatorStats, fundConsensus, marketPulse, observedUniverse } from '@/data/aggregate'
import {
  END_DATE,
  creators,
  fundRows,
  hasHoldingsSnapshot,
  ourProductLines,
  productStats,
  shiftDays,
  shiftRange,
  type Operation,
  type ProductLine,
} from '@/data/market'
import {
  BOARDS,
  CHANNELS,
  TODAY,
  boardSnapshot,
  channelChanges,
  dayOfOffset,
  placements,
  resolveFund,
  universe,
  type Board,
  type Channel,
} from '@/data/industry'
import { fundDossierByCode } from '@/data/fund-dossier'
import { HOUSE_CODES, HOUSE_COMPANY } from '@/data/house'
import { kolLevel } from '@/data/kol-levels'
import {
  MARKET_INDICES, MARKET_TURNOVER, SECTOR_QUOTES, THEME_HOTSPOTS,
  CONTENT_EXPOSURE, COMPANY_CONTENT,
} from '@/data/market-snapshot-mock'
import { NEWS_ITEMS } from '@/data/news-mock'

type Json = Record<string, unknown>

const creatorOf = (id: string) => creators.find(item => item.id === id)

/** 一只基金在某窗口内的操作序列：净申购按天补齐，没有操作的日子记 0 */
function flowSeries(ops: Operation[], from: string, days: number) {
  const confirmed = ops.filter(op => !op.pending)
  return Array.from({ length: days }, (_, index) => {
    const day = shiftDays(from, index)
    const net = confirmed
      .filter(op => op.day === day)
      .reduce((sum, op) => sum + (op.direction === 'buy' ? op.amount : -op.amount), 0)
    return { date: day, net }
  })
}

function statOf(ops: Operation[]) {
  return {
    people: new Set(ops.map(op => op.creatorId)).size,
    amount: ops.reduce((sum, op) => sum + op.amount, 0),
  }
}

/** 产品线内所有份额的操作与持仓合并 */
function lineRows(line: ProductLine) {
  const samples = line.shares.map(fundRows)
  return {
    operations: samples.flatMap(item => item.operations),
    holdings: samples.flatMap(item => item.holdings),
    posts: samples.flatMap(item => item.posts),
  }
}

function overviewMock(): Json {
  const span = 30
  const from = shiftRange(span).from
  const today = END_DATE
  const yesterday = shiftDays(today, -1)

  const funds = ourProductLines.map(line => {
    const rows = lineRows(line)
    const confirmed = rows.operations.filter(op => !op.pending)
    const todayOps = confirmed.filter(op => op.day === today)
    const yesterdayOps = confirmed.filter(op => op.day === yesterday)
    const buy = statOf(todayOps.filter(op => op.direction === 'buy'))
    const sell = statOf(todayOps.filter(op => op.direction === 'sell'))
    const buyBefore = statOf(yesterdayOps.filter(op => op.direction === 'buy'))
    const holdingCount = line.shares.some(share => hasHoldingsSnapshot(share.shareCode))
      ? new Set(rows.holdings.map(row => row.creatorId)).size
      : null
    return {
      code: line.code,
      name: line.name,
      theme: line.theme,
      isUs: true,
      today: { buyPeople: buy.people, buyAmount: buy.amount, sellPeople: sell.people, sellAmount: sell.amount },
      yesterday: { buyPeople: buyBefore.people, buyAmount: buyBefore.amount },
      holders: holdingCount,
    }
  })

  const allOps = ourProductLines.flatMap(line => lineRows(line).operations)
  const series = flowSeries(allOps, from, span)

  return {
    anchorDate: today,
    compareDate: yesterday,
    span,
    totals: {
      buy: funds.reduce((sum, row) => sum + row.today.buyAmount, 0),
      sell: funds.reduce((sum, row) => sum + row.today.sellAmount, 0),
      net: series.reduce((sum, point) => sum + point.net, 0),
    },
    holders: new Set(ourProductLines.flatMap(line => lineRows(line).holdings.map(row => row.creatorId))).size,
    funds,
    dailyFlow: series,
    channelChanges: channelChanges(0),
    pulse: marketPulse(today),
    consensus: fundConsensus(30)
      .filter(row => !row.isUs)
      .slice(0, 6),
  }
}

function productsMock(): Json {
  const span = 30
  return {
    anchorDate: END_DATE,
    span,
    rows: ourProductLines.map(line => {
      const rows = lineRows(line)
      const todayOps = rows.operations.filter(op => !op.pending && op.day === END_DATE)
      return {
        code: line.code,
        name: line.name,
        category: line.category,
        theme: line.theme,
        shares: line.shares.map(share => ({ share: share.share, shareCode: share.shareCode, name: share.name })),
        stats: productStats(line, span),
        today: {
          buyAmount: todayOps.filter(op => op.direction === 'buy').reduce((sum, op) => sum + op.amount, 0),
          buyPeople: new Set(todayOps.filter(op => op.direction === 'buy').map(op => op.creatorId)).size,
          sellAmount: todayOps.filter(op => op.direction === 'sell').reduce((sum, op) => sum + op.amount, 0),
          sellPeople: new Set(todayOps.filter(op => op.direction === 'sell').map(op => op.creatorId)).size,
        },
        flow7: flowSeries(rows.operations, shiftDays(END_DATE, -6), 7),
        channelChanges: channelChanges(0).filter(change => change.code === line.code),
      }
    }),
  }
}

function marketMock(): Json {
  const byTheme = new Map<string, { theme: string; total: number; our: number; peers: number; returns: number[]; best: { name: string; rankNo: number; rankCount: number } | null }>()
  for (const item of universe) {
    const entry = byTheme.get(item.fund.theme) ?? { theme: item.fund.theme, total: 0, our: 0, peers: 0, returns: [], best: null }
    entry.total += 1
    if (item.isUs) entry.our += 1
    else entry.peers += 1
    if (item.return1y !== null) entry.returns.push(item.return1y)
    if (item.rankNo !== null && item.rankCount !== null) {
      if (!entry.best || item.rankNo / item.rankCount < entry.best.rankNo / entry.best.rankCount) {
        entry.best = { name: item.fund.name, rankNo: item.rankNo, rankCount: item.rankCount }
      }
    }
    byTheme.set(item.fund.theme, entry)
  }
  return {
    anchorDate: TODAY,
    coverage: { scope: '已收录基金按赛道聚合', totalFunds: universe.length, example: false },
    themes: [...byTheme.values()].map(entry => ({
      theme: entry.theme,
      fundCount: entry.total,
      ourCount: entry.our,
      peerCount: entry.peers,
      avgReturn1y: entry.returns.length ? entry.returns.reduce((sum, value) => sum + value, 0) / entry.returns.length : null,
      bestRank: entry.best,
    })),
    news: [],
  }
}

function peersRankMock(): Json {
  return {
    anchorDate: TODAY,
    rows: universe.map(item => ({
      code: item.fund.shareCode,
      name: item.fund.name,
      owner: item.owner,
      isUs: item.isUs,
      source: item.source,
      theme: item.fund.theme,
      trackIndex: item.trackIndex,
      aumYuan: item.fund.aum,
      return1y: item.return1y,
      rankNo: item.rankNo,
      rankCount: item.rankCount,
      basis: item.basis,
    })),
  }
}

function peersDirectoryMock(): Json {
  const catalog = [...new Map(universe.map(item => [item.fund.shareCode, item])).values()]
  return {
    anchorDate: TODAY,
    funds: catalog.map(item => ({
      code: item.fund.shareCode,
      name: item.fund.name,
      owner: item.owner,
      category: item.fund.category,
      theme: item.fund.theme,
      archived: item.source !== 'peer',
      hasCreatorData: item.source !== 'peer',
    })),
    companies: [...new Set(universe.map(item => item.owner))].map(owner => ({
      owner,
      fundCount: catalog.filter(item => item.owner === owner).length,
      archivedCount: catalog.filter(item => item.owner === owner && item.source !== 'peer').length,
    })),
  }
}

function peersMatrixMock(): Json {
  return {
    anchorDate: TODAY,
    funds: universe.map(item => ({
      code: item.fund.shareCode,
      name: item.fund.name,
      owner: item.owner,
      isUs: item.isUs,
      theme: item.fund.theme,
      trackIndex: item.trackIndex,
      aumYuan: item.fund.aum,
      return1y: item.return1y,
      rankNo: item.rankNo,
      rankCount: item.rankCount,
      holders: hasHoldingsSnapshot(item.fund.shareCode)
        ? new Set(fundRows(item.fund).holdings.map(row => row.creatorId)).size
        : null,
      net30: (() => {
        const ops = fundRows(item.fund).operations.filter(op => !op.pending && op.day >= shiftRange(30).from)
        return ops.length ? ops.reduce((sum, op) => sum + (op.direction === 'buy' ? op.amount : -op.amount), 0) : null
      })(),
      reads: fundRows(item.fund).posts.length
        ? fundRows(item.fund).posts.reduce((sum, post) => sum + post.reads, 0)
        : null,
    })),
  }
}

function channelsBoardMock(channel: Channel, board: Board, offset: number): Json {
  const snapshot = boardSnapshot(channel, board, offset)
  return {
    channel,
    board,
    statDate: snapshot.date,
    previousDate: snapshot.previousDate,
    rows: snapshot.rows.map(row => ({
      rank: row.rank,
      prevRank: row.prevRank,
      delta: row.delta,
      code: row.code,
      name: row.name,
      owner: row.owner,
      isUs: row.isUs,
    })),
    dropped: snapshot.dropped.map(row => ({ code: row.code, name: row.name, owner: row.owner, isUs: row.isUs, prevRank: row.prevRank })),
    shelves: placements(channel, offset).map(slot => ({
      id: slot.id,
      slot: slot.slot,
      title: slot.title,
      previousTitle: slot.previousTitle,
      products: slot.products,
      observedDate: slot.observedDate,
      landing: slot.landing,
    })),
  }
}

function channelsAnalysisMock(offset: number): Json {
  return {
    statDate: dayOfOffset(offset),
    matrix: CHANNELS.map(channel => ({
      channel,
      cells: BOARDS.map(board => {
        const snapshot = boardSnapshot(channel, board, offset)
        const ours = snapshot.rows.filter(row => row.isUs)
        return {
          board,
          total: snapshot.rows.length,
          our: ours.length,
          bestRank: ours.length ? Math.min(...ours.map(row => row.rank)) : null,
          ourNew: ours.filter(row => row.delta === 'new').length,
          ourDropped: snapshot.dropped.filter(row => row.isUs).length,
        }
      }),
    })),
  }
}

function creatorsMock(): Json {
  const stats = allCreatorStats(30)
  return {
    anchorDate: END_DATE,
    span: 30,
    rows: stats.slice(0, 300).map(stat => ({
      id: stat.creator.id,
      name: stat.creator.name,
      platform: stat.creator.platform,
      fans: stat.creator.fans,
      level: kolLevel(stat.creator.id),
      source: stat.creator.source,
      profileMissing: stat.profileMissing ?? false,
      holdingValue: stat.holdingValue,
      holdingFunds: stat.holdingFunds,
      buy30: stat.buy30,
      buy30Count: stat.buy30Count,
      sell30: stat.sell30,
      sell30Count: stat.sell30Count,
      net30: stat.net30,
      pending: stat.pending,
      lastOp: stat.lastOp,
      posts: stat.posts,
    })),
  }
}

function creatorsFeedMock(): Json {
  const from = shiftRange(7).from
  const items: Json[] = []
  for (const item of observedUniverse) {
    const rows = fundRows(item.fund)
    for (const op of rows.operations) {
      if (op.pending || op.day < from) continue
      items.push({
        type: 'operation',
        id: op.id,
        day: op.day,
        creatorId: op.creatorId,
        creatorName: creatorOf(op.creatorId)?.name ?? op.creatorId,
        platform: creatorOf(op.creatorId)?.platform ?? null,
        fundCode: item.fund.shareCode,
        fundName: item.fund.name,
        direction: op.direction,
        kind: op.kind,
        amount: op.amount,
      })
    }
    for (const post of rows.posts) {
      if (post.day < from) continue
      items.push({
        type: 'post',
        id: post.id,
        day: post.day,
        creatorId: post.creatorId,
        creatorName: creatorOf(post.creatorId)?.name ?? post.creatorId,
        platform: post.platform,
        fundCode: item.fund.shareCode,
        fundName: item.fund.name,
        title: post.title,
        reads: post.reads,
        likes: post.likes,
        comments: post.comments,
        demo: post.demo ?? false,
      })
    }
  }
  items.sort((a, b) => String(b.day).localeCompare(String(a.day)))
  return { anchorDate: END_DATE, span: 7, items: items.slice(0, 200) }
}

function fundOpsMock(code: string): Json | null {
  const item = resolveFund(code)
  if (!item) return null
  const rows = fundRows(item.fund)
  const from = shiftRange(30).from
  return {
    code,
    name: item.fund.name,
    anchorDate: END_DATE,
    span: 30,
    series: flowSeries(rows.operations, from, 30),
    recent: rows.operations
      .filter(op => !op.pending)
      .sort((a, b) => b.day.localeCompare(a.day))
      .slice(0, 20)
      .map(op => ({
        id: op.id,
        day: op.day,
        creatorId: op.creatorId,
        creatorName: creatorOf(op.creatorId)?.name ?? op.creatorId,
        platform: creatorOf(op.creatorId)?.platform ?? null,
        direction: op.direction,
        kind: op.kind,
        amount: op.amount,
        pending: op.pending,
      })),
    pending: rows.operations.filter(op => op.pending).length,
    holdings: rows.holdings
      .toSorted((a, b) => b.amount - a.amount)
      .slice(0, 20)
      .map(row => ({
        creatorId: row.creatorId,
        creatorName: creatorOf(row.creatorId)?.name ?? row.creatorId,
        platform: creatorOf(row.creatorId)?.platform ?? null,
        amount: row.amount,
        returnRate: row.returnRate,
        firstDate: row.firstDate,
      })),
    coverage: fundCoverage(code),
    channelChanges: channelChanges(0).filter(change => change.code === code),
    posts: rows.posts.slice(0, 20).map(post => ({
      id: post.id,
      creatorId: post.creatorId,
      platform: post.platform,
      title: post.title,
      day: post.day,
      reads: post.reads,
      likes: post.likes,
      comments: post.comments,
      demo: post.demo ?? false,
    })),
  }
}

function fundDossierMock(code: string): Json | null {
  const dossier = fundDossierByCode(code)
  if (!dossier) return null
  return {
    ...dossier,
    coverage: fundCoverage(code),
  }
}

function companyMock(owner: string): Json {
  const funds = universe.filter(item => item.owner === owner)
  return {
    owner,
    anchorDate: TODAY,
    isUs: owner === HOUSE_COMPANY,
    funds: funds.map(item => ({
      code: item.fund.shareCode,
      name: item.fund.name,
      theme: item.fund.theme,
      aumYuan: item.fund.aum,
      return1y: item.return1y,
      rankNo: item.rankNo,
      rankCount: item.rankCount,
      isUs: item.isUs,
    })),
    aumTotal: funds.reduce((sum, item) => sum + item.fund.aum, 0),
    boardRows: BOARDS.flatMap(board => {
      const rows = boardSnapshot(CHANNELS[0], board, 0).rows.filter(row => row.owner === owner)
      return rows.length ? [{ board, channel: CHANNELS[0], rows: rows.map(row => ({ code: row.code, name: row.name, rank: row.rank })) }] : []
    }),
  }
}

function creatorDetailMock(creatorId: string): Json {
  const creator = creatorOf(creatorId)
  // 同一只基金会在多个观察日重复出现在 observedUniverse 里，按 shareCode 去重，
  // 否则同一笔持仓会被重复列出（列表 key 冲突）。没有基金代码的脏行直接跳过：
  // 它既进不了基金数，也点不到详情页。
  const holdings = new Map<string, Json>()
  const operations: Operation[] = []
  for (const item of observedUniverse) {
    const rows = fundRows(item.fund)
    const code = item.fund.shareCode
    if (code && !holdings.has(code)) {
      const holding = rows.holdings.find(row => row.creatorId === creatorId)
      if (holding) {
        holdings.set(code, {
          fundCode: code,
          fundName: item.fund.name,
          amount: holding.amount,
          returnRate: holding.returnRate,
          firstDate: holding.firstDate,
        })
      }
    }
    operations.push(...rows.operations.filter(op => op.creatorId === creatorId))
  }
  return {
    id: creatorId,
    name: creator?.name ?? creatorId,
    platform: creator?.platform ?? null,
    fans: creator?.fans ?? 0,
    level: kolLevel(creatorId),
    anchorDate: END_DATE,
    holdings: [...holdings.values()],
    operations: operations
      .sort((a, b) => b.day.localeCompare(a.day))
      .slice(0, 60)
      .map(op => ({
        id: op.id,
        day: op.day,
        fundCode: op.shareCode,
        direction: op.direction,
        kind: op.kind,
        amount: op.amount,
        pending: op.pending,
      })),
    sentiment: { connected: false, items: [] },
  }
}

export function buildMocks(): Record<string, Json> {
  const houseFunds = [...HOUSE_CODES]
  // 样本达人取「数据最全的那位」，空样本对这个接口没有说明力
  const opCount = new Map<string, number>()
  for (const item of observedUniverse) {
    for (const op of fundRows(item.fund).operations) opCount.set(op.creatorId, (opCount.get(op.creatorId) ?? 0) + 1)
  }
  const sampleCreator = [...opCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? creators[0]?.id

  const files: Record<string, Json> = {
    'meta': {
      generatedAt: new Date().toISOString(),
      anchorDate: END_DATE,
      houseCompany: HOUSE_COMPANY,
      houseFunds,
      note: '所有金额单位为元，日期为 YYYY-MM-DD；pending=true 的操作不计入任何合计',
    },
    'overview': overviewMock(),
    'products': productsMock(),
    'favorites': {
      note: '收藏随账号保存；kind=fund|creator|company，id 分别是基金代码 / 达人ID / 公司名；未登录返回空数组',
      rows: [],
    },
    'market': marketMock(),
    'peers-rank': peersRankMock(),
    'peers-directory': peersDirectoryMock(),
    'peers-matrix': peersMatrixMock(),
    'channels-board': channelsBoardMock(CHANNELS[0], BOARDS[0], 0),
    'channels-analysis': channelsAnalysisMock(0),
    'sentiment': {
      scope: 'company',
      connected: false,
      subjects: [],
      events: [],
      note: '当前只按关键词抓公开笔记，未按主体归档，也无情绪判定；接口先按此结构占位',
    },
    // ⚠️ 以下六份都是示例数据，字段结构给后端做契约，数字不是采集结果。
    // 采集依赖分别见 docs/collect-requirements.md：P2-5 行情快照、P1-4 资讯正文、
    // P0-2 达人内容归档、P1-3 舆情主体/情绪/事件。
    'market-indices': { indices: MARKET_INDICES, flow: MARKET_TURNOVER, note: '示例 · 待 P2-5 行情快照' },
    'market-sectors': { rows: SECTOR_QUOTES, note: '示例 · 待 P2-5 行业板块行情与资金流' },
    'market-themes': { rows: THEME_HOTSPOTS, note: '示例 · 待 P2-5 概念与政策数据' },
    'market-news': { rows: NEWS_ITEMS, note: '示例 · 待 P1-4 资讯正文归档' },
    'content-exposure': {
      funds: CONTENT_EXPOSURE,
      companies: COMPANY_CONTENT,
      note: '示例 · 待 P0-2 达人内容归档（阅读 / 曝光 / 互动）',
    },
    'creators': creatorsMock(),
    'creators-feed': creatorsFeedMock(),
    'freshness': {
      anchorDate: END_DATE,
      dimensions: [
        { key: 'nav', label: '基金净值与排名', latest: END_DATE, note: '日频', connected: true },
        { key: 'trade', label: '达人加减仓', latest: END_DATE, note: '日频', connected: true },
        { key: 'holding', label: '达人持仓快照', latest: fundCoverage([...HOUSE_CODES][0]).latest, note: '按批次', connected: true },
        { key: 'channel', label: '渠道榜单与展位', latest: TODAY, note: '按日快照', connected: true },
        { key: 'news', label: '财经资讯', latest: null, note: '未接入', connected: false },
        { key: 'sentiment', label: '舆情归档', latest: null, note: '未接入', connected: false },
        { key: 'content', label: '达人内容与曝光', latest: null, note: '未接入', connected: false },
      ],
    },
  }

  if (sampleCreator) files['creator-detail'] = creatorDetailMock(sampleCreator)

  // 基金详情两份视图各给一只真采样本 + 本司有净值的那只
  for (const code of [...new Set([...houseFunds, '017811'])]) {
    const ops = fundOpsMock(code)
    if (ops) files[`fund-${code}-ops`] = ops
    const dossier = fundDossierMock(code)
    if (dossier) files[`fund-${code}-dossier`] = dossier
  }

  files['company-广发基金'] = companyMock(HOUSE_COMPANY)

  return files
}

/** 给后端看的「一个接口返回什么」清单，dump 时一并写出 */
export const ENDPOINTS = [
  { file: 'meta', api: 'GET /api/institution/meta', params: '—' },
  { file: 'overview', api: 'GET /api/institution/overview', params: 'span=7|30|90' },
  { file: 'products', api: 'GET /api/institution/products', params: 'span, onlyWatched, onlyMoved, sort' },
  { file: 'favorites', api: 'GET /api/institution/favorites', params: 'kind=fund|creator|company' },
  { file: 'market', api: 'GET /api/institution/market/sectors', params: 'scope=all|our|empty' },
  { file: 'peers-rank', api: 'GET /api/institution/peers/rank', params: 'basis, theme, company, vs' },
  { file: 'peers-directory', api: 'GET /api/institution/peers/directory', params: 'dir=funds|companies, q, owner, category' },
  { file: 'peers-matrix', api: 'GET /api/institution/peers/matrix', params: 'codes=a,b,c' },
  { file: 'channels-board', api: 'GET /api/institution/channels/board', params: 'channel, board, date, fund' },
  { file: 'channels-analysis', api: 'GET /api/institution/channels/analysis', params: 'date' },
  { file: 'sentiment', api: 'GET /api/institution/sentiment', params: 'scope=company|fund|creator' },
  { file: 'market-indices', api: 'GET /api/institution/market/indices', params: '—' },
  { file: 'market-sectors', api: 'GET /api/institution/market/sector-quotes', params: 'sort=changePct|netFlowYi' },
  { file: 'market-themes', api: 'GET /api/institution/market/themes', params: '—' },
  { file: 'market-news', api: 'GET /api/institution/market/news', params: 'q, tag, span=7|30' },
  { file: 'content-exposure', api: 'GET /api/institution/content/exposure', params: 'kind=fund|company' },
  { file: 'creators', api: 'GET /api/institution/creators', params: 'view, platform, owner, day, level, q' },
  { file: 'creators-feed', api: 'GET /api/institution/creators/feed', params: 'span, type=all|ops|posts, platform, owner' },
  { file: 'creator-detail', api: 'GET /api/institution/creators/{id}', params: 'product' },
  { file: 'fund-{code}-ops', api: 'GET /api/institution/funds/{code}/ops', params: 'span' },
  { file: 'fund-{code}-dossier', api: 'GET /api/institution/funds/{code}/dossier', params: '—' },
  { file: 'company-{owner}', api: 'GET /api/institution/companies/{owner}', params: '—' },
  { file: 'freshness', api: 'GET /api/institution/meta/freshness', params: '—' },
] as const
