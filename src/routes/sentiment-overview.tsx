import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Download, Sparkles } from 'lucide-react'
import { toast } from '@/components/ui/sonner'
import {
  Chip,
  Donut,
  EntryCardShell,
  HeatBar,
  KpiCard,
  ListRow,
  SectionCard,
  SentimentBar,
  TrendChart,
} from '@/components/sentiment/primitives'
import { AlertSubscription } from '@/components/sentiment/alert-subscription'
import { sentimentDashboardApi } from '@/data/sentiment-dashboard'
import { cn } from '@/lib/utils'

const pendingFeature = (name: string) => toast(`${name}：接口待接入`)

export function SentimentOverview({ sample }: { sample: boolean }) {
  const query = useQuery({
    queryKey: ['sentiments', 'dashboard-overview', sample],
    queryFn: () => sentimentDashboardApi.overview(sample),
    staleTime: 60_000,
  })
  const data = query.data
  if (!data) return <div className="h-[600px] animate-pulse rounded-[14px] bg-muted" />

  const totalPlatformShare = data.platforms.reduce((sum, item) => sum + item.share, 0)

  return (
    <div className="flex flex-col gap-3">
      {/* PAGE HEAD */}
      <div className="flex flex-wrap items-end gap-3.5">
        <h1 className="text-[19px] font-bold tracking-[-0.2px]">公司舆情总览</h1>
        <div className="flex items-center gap-1.5 pb-0.5 text-xs text-ink-tertiary">
          {data.company.name}
          <i className="h-2.5 w-px bg-border" aria-hidden />
          全网 {data.company.platforms} 个平台实时监测
          <i className="h-2.5 w-px bg-border" aria-hidden />
          更新于 {data.company.updatedAt}
        </div>
        <div className="ml-auto flex gap-2">
          <AlertSubscription sample={sample} />
          <button
            type="button"
            onClick={() => pendingFeature('导出日报')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
          >
            <Download size={14} aria-hidden />
            导出日报
          </button>
          <button
            type="button"
            onClick={() => pendingFeature('生成 AI 研判')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/92"
          >
            <Sparkles size={14} aria-hidden />
            生成 AI 研判
          </button>
        </div>
      </div>

      {/* AI BRIEF */}
      <div className="relative flex gap-3.5 overflow-hidden rounded-[14px] border border-primary/15 bg-linear-to-r from-primary/[0.04] via-card to-card px-4 py-3.5 shadow-sm">
        <span className="absolute inset-y-0 left-0 w-[3px] bg-linear-to-b from-primary to-violet-500" aria-hidden />
        <div className="flex w-11 shrink-0 flex-col items-center gap-1.5 pt-px">
          <span className="flex size-[30px] items-center justify-center rounded-[9px] bg-linear-to-br from-primary to-violet-500 shadow-sm">
            <Sparkles size={16} className="text-white" aria-hidden />
          </span>
          <span className="text-[9.5px] font-bold tracking-wide text-violet-500">AI 研判</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-primary">
            {data.aiBrief.title}
            <em className="text-[11px] font-medium text-ink-tertiary not-italic">{data.aiBrief.meta}</em>
          </div>
          <p className="text-[12.5px] leading-relaxed text-foreground/80">
            {data.aiBrief.body.map((segment, index) => (
              <span
                key={index}
                className={cn(
                  segment.tone === 'neg' && 'font-bold text-destructive',
                  segment.tone === 'pos' && 'font-semibold text-sentiment-positive',
                  segment.tone === 'brand' && 'font-semibold text-primary',
                )}
              >
                {segment.text}
              </span>
            ))}
          </p>
        </div>
        <button
          type="button"
          onClick={() => pendingFeature('完整研判')}
          className="flex shrink-0 items-center gap-1 self-center rounded-[7px] bg-primary/[0.07] px-2.5 py-1.5 text-[11.5px] font-semibold whitespace-nowrap text-primary transition-colors hover:bg-primary/[0.13]"
        >
          完整研判
          <ChevronRight size={12} aria-hidden />
        </button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-4">
        {data.kpis.map(kpi => <KpiCard key={kpi.label} {...kpi} />)}
      </div>

      {/* TREND + HEALTH */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <SectionCard
          title="舆情声量趋势"
          actions={
            <button type="button" onClick={() => pendingFeature('事件时间轴')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              查看事件时间轴
              <ChevronRight size={11} aria-hidden />
            </button>
          }
          bodyClassName="flex flex-col px-4 pt-2 pb-3.5"
        >
          <div className="flex flex-wrap items-center gap-3.5 py-0.5 pb-2.5 text-[11px] text-ink-secondary">
            {[
              { label: '正面', color: 'var(--sentiment-positive)' },
              { label: '中性', color: 'color-mix(in oklab, var(--muted-foreground) 42%, transparent)' },
              { label: '负面', color: 'var(--destructive)' },
            ].map(item => (
              <span key={item.label} className="flex items-center gap-1">
                <i className="size-2 rounded-[2.5px]" style={{ background: item.color }} aria-hidden />
                {item.label}
              </span>
            ))}
            <span className="ml-1.5 flex items-center gap-1 text-ink-tertiary">
              已标注 {data.trend.events.length} 个事件峰值
            </span>
          </div>
          <TrendChart series={data.trend.series} xLabels={data.trend.xLabels} yTicks={data.trend.yTicks} events={data.trend.events} />
        </SectionCard>

        <SectionCard title="舆情健康度" meta="正负情绪结构 · 0-100 分" bodyClassName="flex flex-col">
          <div className="flex items-center gap-3.5 px-4 pt-1.5 pb-3">
            <Donut score={data.health.score} positive={data.health.positive} neutral={data.health.neutral} negative={data.health.negative} />
            <div className="flex flex-1 flex-col gap-1.5 text-[11.5px]">
              {[
                { label: '正面', value: data.health.positive, pct: data.health.positivePct, color: 'var(--sentiment-positive)' },
                { label: '中性', value: data.health.neutral, pct: data.health.neutralPct, color: 'color-mix(in oklab, var(--muted-foreground) 42%, transparent)' },
                { label: '负面', value: data.health.negative, pct: data.health.negativePct, color: 'var(--destructive)' },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <i className="size-[7px] shrink-0 rounded-[2px]" style={{ background: item.color }} aria-hidden />
                  <span className="w-6.5 text-ink-secondary">{item.label}</span>
                  <span className="ml-auto font-bold tabular-nums">{item.value.toLocaleString('zh-CN')}</span>
                  <span className="w-8.5 text-right text-[10.5px] text-ink-tertiary tabular-nums">{item.pct.toFixed(1)}%</span>
                </div>
              ))}
              <div className="my-0.5 h-px bg-border" aria-hidden />
              <p className="text-[10.5px] text-ink-tertiary">{data.health.delta}</p>
            </div>
          </div>

          <div className="px-4 pt-0.5 pb-3">
            <div className="relative h-1.5 rounded-[3px] bg-muted">
              <i
                className="absolute inset-y-0 left-0 rounded-[3px]"
                style={{ width: `${data.health.score}%`, background: 'linear-gradient(90deg,#F3AFAF,#EE8B00 52%,#0EA372)' }}
                aria-hidden
              />
              <s
                className="absolute -top-[3px] -bottom-[3px] w-[1.5px] rounded bg-destructive opacity-75"
                style={{ left: `${data.health.baseline}%` }}
                aria-hidden
              />
              <em
                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sentiment-positive bg-white shadow-sm"
                style={{ left: `${data.health.score}%` }}
                aria-hidden
              />
            </div>
            <div className="relative mt-1 h-3 text-[9.5px] text-ink-tertiary tabular-nums">
              <span className="absolute top-0 left-0">0</span>
              <span className="absolute top-0 -translate-x-1/2 font-semibold text-destructive" style={{ left: `${data.health.baseline}%` }}>
                预警线 {data.health.baseline}
              </span>
              <span className="absolute top-0 right-0">100</span>
            </div>
          </div>

          <div className="border-t border-border px-4 pt-2.5 pb-3.5">
            <div className="mb-2 flex items-center text-[11px] font-semibold text-ink-secondary">
              平台声量分布
              <span className="ml-auto text-[10px] font-normal text-ink-tertiary">共 {data.company.platforms} 个数据源</span>
            </div>
            <div className="mb-2.5 flex h-[7px] overflow-hidden rounded bg-muted" aria-hidden>
              {data.platforms.map(item => (
                <i key={item.name} style={{ width: `${(item.share / totalPlatformShare) * 100}%`, background: item.color }} />
              ))}
            </div>
            <div className="grid grid-flow-col grid-cols-2 grid-rows-4 gap-x-3 gap-y-1">
              {data.platforms.map(item => (
                <span key={item.name} className="flex items-center gap-1 text-[10px] whitespace-nowrap text-ink-secondary">
                  <em className="size-[7px] shrink-0 rounded-[2px]" style={{ background: item.color }} aria-hidden />
                  {item.name}
                  <b className="ml-auto font-bold text-foreground tabular-nums">{item.share}%</b>
                </span>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ALERT */}
      <SectionCard className="border-destructive/20">
        <header className="flex flex-wrap items-center gap-2.5 border-b border-destructive/10 px-4 py-3">
          <h2 className="flex items-center gap-2 text-[13.5px] font-bold tracking-tight">
            高风险预警与待处置
            <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-[5px] bg-destructive px-1.5 text-[11px] font-bold text-destructive-foreground tabular-nums">
              {data.alertCounts.pending}
            </span>
          </h2>
          <div className="flex items-center gap-1">
            <Chip label={`待处置 ${data.alertCounts.pending}`} tone="neg" />
            <Chip label={`处置中 ${data.alertCounts.processing}`} />
            <Chip label={`今日已闭环 ${data.alertCounts.closed}`} tone="pos" />
          </div>
          <button type="button" onClick={() => pendingFeature('全部预警')} className="ml-auto flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
            全部预警
            <ChevronRight size={11} aria-hidden />
          </button>
        </header>
        {data.alerts.map(alert => (
          <div
            key={alert.title}
            className="grid grid-cols-[38px_minmax(0,1fr)] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-destructive/[0.02] md:grid-cols-[38px_minmax(0,1fr)_132px_148px]"
          >
            <span
              className={cn(
                'flex size-[34px] items-center justify-center rounded-[9px] text-[11px] font-extrabold tracking-[-0.3px]',
                alert.level === 'P0' && 'bg-destructive text-destructive-foreground shadow-sm',
                alert.level === 'P1' && 'bg-destructive/10 text-destructive',
                alert.level === 'P2' && 'bg-muted text-ink-secondary',
              )}
            >
              {alert.level}
            </span>
            <div className="min-w-0">
              <p className="mb-1 cursor-pointer text-[13px] leading-snug font-semibold text-foreground hover:text-primary">{alert.title}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-tertiary">
                {alert.tags.map(tag => <Chip key={tag.label} label={tag.label} tone={tag.tone} />)}
                <span>{alert.relation}</span>
              </div>
            </div>
            <div className="text-right">
              <b className="text-base font-bold tracking-[-0.4px] tabular-nums">
                {alert.count}
                <i className="ml-0.5 text-[10px] font-medium text-ink-tertiary not-italic">条</i>
              </b>
              <div className={cn('mt-px text-[10.5px] font-semibold tabular-nums', alert.changeTone === 'warn' ? 'text-pending-foreground' : 'text-destructive')}>
                {alert.change}
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              {alert.actions.map(action => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => pendingFeature(action.label)}
                  className={cn(
                    'inline-flex h-6.5 items-center rounded-md px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition-colors',
                    action.primary
                      ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                      : 'border border-border bg-card text-ink-secondary hover:border-foreground/15 hover:text-foreground',
                  )}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </SectionCard>

      {/* ENTRY CARDS */}
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {data.entries.map(entry => <EntryCardShell key={entry.key} entry={entry} onOpen={() => pendingFeature(entry.name)} />)}
      </div>

      {/* 3 COLUMNS */}
      <div className="grid gap-3 xl:grid-cols-3">
        <SectionCard
          title="产品舆情 TOP 5"
          actions={
            <button type="button" onClick={() => pendingFeature('全部产品')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              全部 48 只
              <ChevronRight size={11} aria-hidden />
            </button>
          }
          bodyClassName="px-2 pt-1.5 pb-2.5"
        >
          {data.topProducts.map(product => (
            <ListRow key={product.code}>
              <span className={cn('w-4 shrink-0 text-[11px] font-bold tabular-nums', product.rank <= 2 ? 'text-primary' : 'text-ink-tertiary')}>{product.rank}</span>
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-1.5 text-[12.5px] font-semibold">
                  <span className="truncate">{product.name}</span>
                  <span className="text-[10.5px] font-normal text-ink-tertiary tabular-nums">{product.code}</span>
                </div>
                <SentimentBar positive={product.bars[0].width} neutral={product.bars[1].width} negative={product.bars[2].width} className="h-1 w-full" />
              </div>
              <div className="w-14 shrink-0 text-right">
                <b className="text-[13.5px] font-bold tracking-[-0.2px] tabular-nums">{product.volume}</b>
                <em className="block text-[10px] text-ink-tertiary not-italic tabular-nums">负 {product.negativeRate}%</em>
              </div>
              <Chip label={product.status} tone={product.status === '需压制' ? 'neg' : product.status === '陪伴中' ? 'warn' : 'pos'} />
            </ListRow>
          ))}
        </SectionCard>

        <SectionCard
          title="板块情绪温度"
          actions={
            <button type="button" onClick={() => pendingFeature('全部赛道')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              全市场 12 赛道
              <ChevronRight size={11} aria-hidden />
            </button>
          }
          bodyClassName="px-2 pt-1.5 pb-2.5"
        >
          {data.sectorTemps.map(sector => (
            <ListRow key={sector.name}>
              <span className="w-[74px] shrink-0 truncate text-xs font-semibold tracking-[-0.2px]">{sector.name}</span>
              <HeatBar heat={sector.heat} long={sector.long} short={sector.short} level={sector.level} />
              <span className="w-8.5 shrink-0 text-right text-xs font-bold tabular-nums">{sector.heat}</span>
            </ListRow>
          ))}
        </SectionCard>

        <SectionCard
          title="达人观点动向"
          actions={
            <button type="button" onClick={() => pendingFeature('达人列表')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              326 位达人
              <ChevronRight size={11} aria-hidden />
            </button>
          }
          bodyClassName="px-2 pt-1.5 pb-2.5"
        >
          {data.creatorMoves.map(creator => (
            <ListRow key={creator.name}>
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary/70 text-[11px] font-bold text-primary-foreground">
                {creator.initial}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1 text-[12.5px] font-semibold">
                  <span className="truncate">{creator.name}</span>
                  <em className={cn('rounded-[3px] px-1 text-[9px] leading-[13px] font-bold not-italic', creator.mark === '实盘' ? 'bg-sentiment-positive/10 text-sentiment-positive-ink' : 'bg-muted text-ink-secondary')}>
                    {creator.mark}
                  </em>
                  <em className="truncate text-[10px] font-normal text-ink-tertiary not-italic">{creator.platform} · {creator.fans}</em>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-ink-tertiary">
                  <Chip label={creator.direction} tone={creator.direction === '看多' ? 'warn' : creator.direction === '看空' ? 'plain' : 'plain'} />
                  <span className="truncate">{creator.focus}</span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className={cn('text-[10px] whitespace-nowrap tabular-nums', creator.opTone === 'buy' && 'text-destructive', creator.opTone === 'sell' && 'text-positive', !creator.opTone && 'text-ink-tertiary')}>
                  {creator.op}
                  {creator.opValue && <b className="ml-0.5 font-bold">{creator.opValue}</b>}
                </div>
                <div className="text-[10px] whitespace-nowrap text-ink-tertiary tabular-nums">{creator.extra}</div>
              </div>
            </ListRow>
          ))}
        </SectionCard>
      </div>

      {/* FEED */}
      <SectionCard
        title="全网实时信息流"
        meta={`自动刷新 · 12s`}
        bodyClassName="pt-1"
      >
        <div className="flex flex-wrap items-center gap-1 px-4 pb-2.5">
          {['全部', '负面', '垂类社区', '短视频', '媒体 / 官媒'].map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => pendingFeature(`信息流筛选：${label}`)}
              className={cn(
                'h-6 rounded-md px-2.5 text-[11.5px] font-medium transition-colors',
                index === 0 ? 'bg-primary/10 font-semibold text-primary' : 'text-ink-secondary hover:bg-muted',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-y border-border bg-surface-subtle">
                {['时间', '平台', '账号 / 影响力', '内容摘要', '情感', '关联对象', '操作'].map((head, index) => (
                  <th
                    key={head}
                    className={cn(
                      'px-3 py-2 text-[10.5px] font-semibold tracking-wide whitespace-nowrap text-ink-tertiary',
                      index === 0 && 'pl-4 w-14',
                      index === 1 && 'w-28',
                      index === 2 && 'w-44',
                      index === 5 && 'w-36',
                      index === 6 && 'w-20 pr-4 text-right',
                    )}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.feed.map(row => (
                <tr key={row.time + row.account} className="border-b border-border last:border-b-0 hover:bg-primary/[0.02]">
                  <td className="py-2.5 pr-3 pl-4 text-[11px] whitespace-nowrap text-ink-tertiary tabular-nums">{row.time}</td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-ink-secondary">
                      {row.platform}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="text-[11.5px] font-semibold">{row.account}</span>
                    <span className={cn('ml-1 rounded px-1 text-[9.5px] font-bold', row.danger ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
                      {row.level}
                    </span>
                  </td>
                  <td className="max-w-[520px] px-3 py-2.5 text-xs leading-relaxed text-foreground/85">
                    {row.content.map((segment, index) => (
                      <span key={index} className={cn(segment.mark === 'neg' && 'font-semibold text-destructive', segment.mark === 'pos' && 'font-semibold text-sentiment-positive')}>
                        {segment.text}
                      </span>
                    ))}
                  </td>
                  <td className="px-3 py-2.5">
                    <Chip label={row.tone} tone={row.tone === '负面' ? 'neg' : row.tone === '正面' ? 'pos' : row.tone === '中性偏正' ? 'warn' : 'plain'} />
                  </td>
                  <td className="px-3 py-2.5">
                    <Chip label={row.target} tone={row.danger ? 'neg' : 'plain'} />
                  </td>
                  <td className="py-2.5 pr-4 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => pendingFeature(row.action)}
                      className={cn(
                        'inline-flex h-6.5 items-center rounded-md px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition-colors',
                        row.danger
                          ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                          : 'border border-border bg-card text-ink-secondary hover:border-foreground/15 hover:text-foreground',
                      )}
                    >
                      {row.action}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* FOOTER */}
      <div className="mt-1 flex flex-wrap items-center gap-2.5 border-t border-border pt-3.5 text-[10.5px] text-ink-tertiary">
        <span>监测范围</span>
        <div className="flex flex-wrap gap-1.5">
          {data.sources.map(source => (
            <span key={source} className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-ink-secondary">
              {source}
            </span>
          ))}
        </div>
        <span className="ml-auto">最后同步 {data.company.updatedAt}</span>
      </div>
    </div>
  )
}
