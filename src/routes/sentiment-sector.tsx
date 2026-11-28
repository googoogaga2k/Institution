import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Sparkles } from 'lucide-react'
import { toast } from '@/components/ui/sonner'
import { Chip, HeatBar, KpiCard, SectionCard } from '@/components/sentiment/primitives'
import { sentimentDashboardApi } from '@/data/sentiment-dashboard'
import { cn } from '@/lib/utils'

const pendingFeature = (name: string) => toast(`${name}：接口待接入`)

const QUADRANT_STYLE = {
  green: { cell: 'border-[#DCF0E6] bg-[#F0FAF6]', head: 'text-[#0A7B58]', dot: 'bg-sentiment-positive' },
  red: { cell: 'border-[#F7E2E2] bg-[#FEF4F4]', head: 'text-[#C22A2A]', dot: 'bg-destructive' },
  blue: { cell: 'border-[#E0E9FB] bg-[#F3F7FF]', head: 'text-[#2450D4]', dot: 'bg-primary' },
  gray: { cell: 'border-[#EBEFF5] bg-[#F8FAFC]', head: 'text-ink-secondary', dot: 'bg-ink-tertiary' },
} as const

export function SentimentSector({ sample }: { sample: boolean }) {
  const query = useQuery({
    queryKey: ['sentiments', 'dashboard-sector', sample],
    queryFn: () => sentimentDashboardApi.sector(sample),
    staleTime: 60_000,
  })
  const data = query.data
  if (!data) return <div className="h-[600px] animate-pulse rounded-[14px] bg-muted" />

  return (
    <div className="flex flex-col gap-3">
      {/* PAGE HEAD */}
      <div className="flex flex-wrap items-end gap-3.5">
        <h1 className="text-[19px] font-bold tracking-[-0.2px]">板块赛道舆情</h1>
        <div className="flex items-center gap-1.5 pb-0.5 text-xs text-ink-tertiary">
          全市场 12 个赛道
          <i className="h-2.5 w-px bg-border" aria-hidden />
          赛道声量 5,382 条
          <i className="h-2.5 w-px bg-border" aria-hidden />
          可植入选题 28 条
        </div>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => pendingFeature('赛道订阅设置')}
            className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
          >
            赛道订阅设置
          </button>
          <button
            type="button"
            onClick={() => pendingFeature('生成软营销选题包')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/92"
          >
            <Sparkles size={14} aria-hidden />
            生成软营销选题包
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-6">
        {data.kpis.map(kpi => <KpiCard key={kpi.label} {...kpi} />)}
      </div>

      {/* 四象限 + 热度榜 */}
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_384px]">
        <SectionCard title="赛道情绪四象限" meta="气泡大小 = 声量 · 点击查看赛道">
          <div className="grid grid-cols-2 gap-2 px-4 pt-1 pb-2.5">
            {data.quadrants.map(quadrant => {
              const style = QUADRANT_STYLE[quadrant.key]
              return (
                <div key={quadrant.key} className={cn('min-h-28 rounded-[10px] border px-3 pt-2.5 pb-3', style.cell)}>
                  <div className={cn('mb-2 flex items-center gap-1.5 text-[11px] font-bold', style.head)}>
                    <i className={cn('size-1.5 rounded-full', style.dot)} aria-hidden />
                    {quadrant.title}
                    <span className="text-[9.5px] font-normal text-ink-tertiary">{quadrant.sub}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {quadrant.items.map(item => (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => pendingFeature(item.name)}
                        className="rounded-[5px] border border-foreground/[0.06] bg-card px-1.5 py-1 text-[10.5px] font-semibold whitespace-nowrap text-foreground/85 transition-colors hover:border-primary/30"
                      >
                        {item.name}
                        <b className="ml-1 font-extrabold tabular-nums">{item.heat}</b>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex flex-col gap-2.5 px-4 pb-3.5">
            {data.insights.map(insight => (
              <div key={insight.key} className="flex gap-2 text-[11.5px] leading-relaxed text-foreground/75">
                <i className="mt-1.5 size-1 shrink-0 rounded-full bg-primary/60" aria-hidden />
                <p>
                  <b className="font-bold text-foreground">{insight.key}</b>
                  {insight.text}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="赛道热度榜" meta="12 个赛道" bodyClassName="px-2 pt-1.5 pb-2.5">
          {data.sectors.map(sector => (
            <div key={sector.name} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-hover">
              <span className="w-[74px] shrink-0 truncate text-xs font-semibold tracking-[-0.2px]">{sector.name}</span>
              <HeatBar heat={sector.heat} long={sector.long} short={sector.short} level={sector.level} />
              <span className="w-8.5 shrink-0 text-right text-xs font-bold tabular-nums">{sector.heat}</span>
            </div>
          ))}
        </SectionCard>
      </div>

      {/* 内容机会池 */}
      <SectionCard
        title="内容机会池"
        actions={
          <button type="button" onClick={() => pendingFeature('全部选题')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
            28 条可植入选题 · 按匹配度排序
            <ChevronRight size={11} aria-hidden />
          </button>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 pt-2.5 pb-2.5">
          {[
            { label: '全部', count: 28 },
            { label: '半导体', count: 8 },
            { label: 'CPO', count: 6 },
            { label: 'AI 算力', count: 5 },
            { label: '创新药', count: 5 },
          ].map((filter, index) => (
            <button
              key={filter.label}
              type="button"
              onClick={() => pendingFeature(`筛选：${filter.label}`)}
              className={cn(
                'h-6 rounded-md px-2.5 text-[11px] font-medium transition-colors',
                index === 0 ? 'bg-primary/10 font-semibold text-primary' : 'bg-muted text-ink-secondary hover:bg-muted/70',
              )}
            >
              {filter.label} {filter.count}
            </button>
          ))}
        </div>
        {data.opportunities.map(opportunity => (
          <div key={opportunity.title} className="flex items-start gap-2.5 border-b border-border px-4 py-3 last:border-b-0 hover:bg-primary/[0.02]">
            <div className="min-w-0 flex-1">
              <p className="mb-1.5 text-[12.5px] leading-relaxed font-semibold text-foreground">{opportunity.title}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-tertiary">
                <span className="rounded bg-muted px-1.5 py-0.5">{opportunity.platform}</span>
                <span>{opportunity.author} · {opportunity.stats}</span>
                <Chip label={opportunity.tone} tone="pos" />
                <Chip label={opportunity.angle} tone="brand" />
                <Chip label={opportunity.match} tone="pos" />
              </div>
            </div>
            <div className="flex shrink-0 items-start">
              <button
                type="button"
                onClick={() => pendingFeature('加入选题')}
                className="inline-flex h-6.5 items-center rounded-md border border-border bg-card px-2.5 text-[11.5px] font-semibold whitespace-nowrap text-ink-secondary transition-colors hover:text-foreground"
              >
                加入选题
              </button>
            </div>
          </div>
        ))}
      </SectionCard>
    </div>
  )
}
