import { useQuery } from '@tanstack/react-query'
import { Download, ChevronRight } from 'lucide-react'
import { toast } from '@/components/ui/sonner'
import { Chip, KpiCard, SectionCard } from '@/components/sentiment/primitives'
import { sentimentDashboardApi, type KolRow } from '@/data/sentiment-dashboard'
import { cn } from '@/lib/utils'

const pendingFeature = (name: string) => toast(`${name}：接口待接入`)

function directionTone(direction: KolRow['direction']) {
  if (direction === '看多') return 'warn' as const
  if (direction === '看空') return 'plain' as const
  return 'plain' as const
}

export function SentimentKol({ sample }: { sample: boolean }) {
  const query = useQuery({
    queryKey: ['sentiments', 'dashboard-kol', sample],
    queryFn: () => sentimentDashboardApi.kol(sample),
    staleTime: 60_000,
  })
  const data = query.data
  if (!data) return <div className="h-[600px] animate-pulse rounded-[14px] bg-muted" />

  const diagnosis = data.diagnosis
  const maxBull = Math.max(...data.matrix.rows.map(row => row.values[0]))

  return (
    <div className="flex flex-col gap-3">
      {/* PAGE HEAD */}
      <div className="flex flex-wrap items-end gap-3.5">
        <h1 className="text-[19px] font-bold tracking-[-0.2px]">达人观点舆情</h1>
        <div className="flex items-center gap-1.5 pb-0.5 text-xs text-ink-tertiary">
          326 位监测达人
          <i className="h-2.5 w-px bg-border" aria-hidden />
          24h 新增观点 189 条
          <i className="h-2.5 w-px bg-border" aria-hidden />
          公开操作 17 笔
        </div>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => pendingFeature('订阅达人')}
            className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
          >
            订阅达人
          </button>
          <button
            type="button"
            onClick={() => pendingFeature('导出观点清单')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
          >
            <Download size={14} aria-hidden />
            导出观点清单
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-6">
        {data.kpis.map(kpi => <KpiCard key={kpi.label} {...kpi} />)}
      </div>

      {/* 达人榜 + 档案 */}
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_372px]">
        <SectionCard
          title="达人观点榜"
          meta="区分公开实盘观察与纯观点"
          actions={
            <button type="button" onClick={() => pendingFeature('按影响力排序')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              按影响力排序
              <ChevronRight size={11} aria-hidden />
            </button>
          }
        >
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 pt-2.5 pb-2.5">
            {data.filters.map((filter, index) => (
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-subtle">
                  {['达人 / 平台', '信源', '粉丝量', '当前观点', '关注方向', '近 3 日公开操作'].map((head, index) => (
                    <th
                      key={head}
                      className={cn(
                        'px-3 py-2 text-[10.5px] font-semibold tracking-wide whitespace-nowrap text-ink-tertiary',
                        index === 0 && 'pl-4',
                        index === 5 && 'pr-4 text-right',
                      )}
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map(row => (
                  <tr key={row.name} className="border-b border-border last:border-b-0 hover:bg-primary/[0.02]">
                    <td className="py-2.5 pr-3 pl-4">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary/70 text-[11px] font-bold text-primary-foreground">
                          {row.initial}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-[12.5px] font-semibold">
                            <span className="truncate">{row.name}</span>
                            <em className={cn('rounded-[3px] px-1 text-[9px] leading-[13px] font-bold not-italic', row.mark === '实盘' ? 'bg-sentiment-positive/10 text-sentiment-positive-ink' : 'bg-muted text-ink-secondary')}>
                              {row.mark}
                            </em>
                          </div>
                          <div className="text-[10px] text-ink-tertiary">{row.platform} · 更新 {row.updatedAt}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <Chip label={row.mark === '实盘' ? '实盘观察' : '纯观点'} tone={row.mark === '实盘' ? 'pos' : 'plain'} />
                    </td>
                    <td className="px-3 py-2.5 text-[11.5px] tabular-nums">{row.fans}</td>
                    <td className="px-3 py-2.5">
                      <Chip label={row.direction} tone={directionTone(row.direction)} />
                    </td>
                    <td className="px-3 py-2.5 text-[11.5px] text-ink-secondary">{row.focus}</td>
                    <td className="py-2.5 pr-4 pl-3 text-right">
                      <div className={cn('text-[11.5px] font-semibold tabular-nums', row.changeTone === 'buy' && 'text-destructive', row.changeTone === 'sell' && 'text-positive')}>
                        {row.change}
                      </div>
                      <div className="text-[10px] text-ink-tertiary tabular-nums">{row.position}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* 档案卡 */}
        <section className="flex flex-col overflow-hidden rounded-[14px] border border-border bg-card pb-3.5 shadow-sm">
          <header className="flex items-start gap-2 border-b border-border px-4 pt-3.5 pb-2.5">
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold tracking-[-0.2px]">{diagnosis.name}</h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-ink-tertiary">
                <Chip label={diagnosis.mark === '实盘' ? '实盘观察' : '纯观点'} tone={diagnosis.mark === '实盘' ? 'pos' : 'plain'} />
                <span>{diagnosis.platform}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => pendingFeature('切换达人')}
              className="ml-auto inline-flex h-6.5 shrink-0 items-center rounded-md border border-border bg-card px-2.5 text-[11.5px] font-semibold text-ink-secondary transition-colors hover:text-foreground"
            >
              切换达人
            </button>
          </header>

          <div className="grid grid-cols-3 gap-2 px-4 pt-2.5">
            {diagnosis.metrics.map(metric => (
              <div key={metric.label} className="rounded-lg bg-muted/60 px-2 py-1.5">
                <div className="text-[10.5px] text-ink-tertiary">{metric.label}</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums">{metric.value}</div>
              </div>
            ))}
          </div>

          <div className="mt-2.5 px-4 text-[11px] font-bold text-ink-secondary">公开观点方向</div>
          <div className="mt-1 flex flex-wrap gap-1.5 px-4">
            {diagnosis.directions.map(direction => (
              <Chip key={direction.label} label={direction.label} tone={direction.tone === 'pos' ? 'pos' : direction.tone === 'neg' ? 'neg' : 'plain'} />
            ))}
          </div>

          <div className="mt-3 px-4">
            <div className="mb-1.5 flex items-center text-[11px] font-bold text-ink-secondary">
              近 30 日观点演变
              <span className="ml-auto text-[10px] font-normal text-ink-tertiary">附原帖日期</span>
            </div>
            <ol className="relative border-l border-border pl-3.5">
              {diagnosis.timeline.map(item => (
                <li key={item.date} className="relative pb-2.5 last:pb-0">
                  <i className="absolute top-1 -left-[18px] size-1.5 rounded-full border-2 border-primary bg-card" aria-hidden />
                  <div className="text-[9.5px] text-ink-tertiary tabular-nums">{item.date}</div>
                  <div className="mt-0.5 text-[11.5px] leading-snug text-foreground/80">{item.text}</div>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-2 px-4">
            <div className="mb-1.5 text-[11px] font-bold text-ink-secondary">公开实盘交易观察</div>
            <div className="rounded-lg bg-muted/50 px-2.5 py-1.5">
              {diagnosis.trades.map(trade => (
                <div key={trade.date + trade.fund} className="flex items-center gap-2 py-0.5 text-[10.5px] text-ink-secondary">
                  <span className="tabular-nums">{trade.date}</span>
                  <span className="min-w-0 flex-1 truncate">{trade.fund}</span>
                  <span>{trade.action}</span>
                  <b className={cn('font-bold tabular-nums', trade.action === '买入' ? 'text-destructive' : 'text-positive')}>{trade.amount}</b>
                </div>
              ))}
            </div>
          </div>

          <p className="mx-4 mt-2 text-[10px] leading-relaxed text-ink-tertiary">
            实盘数据采集自达人公开主页，仅作交易观察，不构成申购归因。
          </p>
        </section>
      </div>

      {/* 多空矩阵 + 大额操作 */}
      <div className="grid gap-3 xl:grid-cols-2">
        <SectionCard title="板块多空观点分布" meta="326 位达人 · 24h 观点归集">
          <div className="overflow-x-auto p-4">
            <table className="w-full border-separate border-spacing-[3px] text-center">
              <thead>
                <tr>
                  <th className="px-1 py-0.5 text-left text-[10px] font-semibold text-ink-tertiary">板块</th>
                  {data.matrix.cols.map(col => (
                    <th key={col} className="px-1 py-0.5 text-[10px] font-semibold text-ink-tertiary">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.matrix.rows.map(row => (
                  <tr key={row.name}>
                    <td className="px-0 py-1.5 text-left text-[11.5px] font-semibold whitespace-nowrap">{row.name}</td>
                    <td className="rounded-[5px] px-1 py-1.5 text-[10.5px] font-semibold text-white tabular-nums" style={{ background: `color-mix(in oklab, #DF6136 ${Math.round((row.values[0] / maxBull) * 88)}%, white)` }}>
                      {row.values[0]}
                    </td>
                    <td className="rounded-[5px] bg-muted px-1 py-1.5 text-[10.5px] font-semibold text-ink-secondary tabular-nums">{row.values[1]}</td>
                    <td className="rounded-[5px] px-1 py-1.5 text-[10.5px] font-semibold tabular-nums" style={{ background: `color-mix(in oklab, var(--muted-foreground) ${row.values[2]}%, white)` }}>
                      {row.values[2]}
                    </td>
                    <td className={cn('px-1 py-1.5 text-[10.5px] font-bold tabular-nums', row.values[3] >= 0 ? 'text-destructive' : 'text-positive')}>
                      {row.values[3] > 0 ? `+${row.values[3]}` : row.values[3]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="今日大额操作追踪" meta="17 笔 · 净流入 +186.4 万">
          {data.flows.map(flow => (
            <div key={flow.time + flow.fund} className="flex items-center gap-2.5 border-b border-dashed border-border px-4 py-2 last:border-b-0">
              <span className="text-[11px] whitespace-nowrap text-ink-tertiary tabular-nums">{flow.time}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold">
                  {flow.name}
                  <span className="ml-1 text-[10px] font-normal text-ink-tertiary">{flow.platform}</span>
                </div>
                <div className="text-[10.5px] text-ink-tertiary">{flow.fund} · {flow.action}</div>
              </div>
              <Chip label={`${flow.action} ${flow.amount}`} tone={flow.action === '买入' ? 'warn' : 'plain'} />
            </div>
          ))}
        </SectionCard>
      </div>

      {/* 观点流水 */}
      <SectionCard title="观点流水" meta="实时 · 每 5 分钟更新">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-y border-border bg-surface-subtle">
                {['时间', '达人', '平台', '观点摘要', '涉及板块', '倾向', '影响力'].map((head, index) => (
                  <th
                    key={head}
                    className={cn(
                      'px-3 py-2 text-[10.5px] font-semibold tracking-wide whitespace-nowrap text-ink-tertiary',
                      index === 0 && 'w-14 pl-4',
                      index === 6 && 'pr-4 text-right',
                    )}
                  >
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.opinions.map(opinion => (
                <tr key={opinion.time + opinion.name} className="border-b border-border last:border-b-0 hover:bg-primary/[0.02]">
                  <td className="py-2.5 pr-3 pl-4 text-[11px] whitespace-nowrap text-ink-tertiary tabular-nums">{opinion.time}</td>
                  <td className="px-3 py-2.5 text-[11.5px] font-semibold whitespace-nowrap">{opinion.name}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px] whitespace-nowrap text-ink-secondary">{opinion.platform}</span>
                  </td>
                  <td className="max-w-[420px] px-3 py-2.5 text-xs leading-relaxed text-foreground/85">{opinion.summary}</td>
                  <td className="px-3 py-2.5 text-[11px] whitespace-nowrap text-ink-secondary">{opinion.sector}</td>
                  <td className="px-3 py-2.5">
                    <Chip label={opinion.direction} tone={directionTone(opinion.direction)} />
                  </td>
                  <td className="py-2.5 pr-4 pl-3 text-right text-[10.5px] whitespace-nowrap text-ink-tertiary">{opinion.influence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  )
}
