import { useQuery } from '@tanstack/react-query'
import { ChevronRight, FileText, Sparkles } from 'lucide-react'
import { toast } from '@/components/ui/sonner'
import { Chip, DualLineChart, KpiCard, SectionCard, SentimentBar } from '@/components/sentiment/primitives'
import { sentimentDashboardApi, type ProductRow } from '@/data/sentiment-dashboard'
import { cn } from '@/lib/utils'

const pendingFeature = (name: string) => toast(`${name}：接口待接入`)

const STATUS_TONE = { 正常: 'pos', 需压制: 'neg', 陪伴中: 'warn' } as const

/** 矩阵热力：按数值分 5 档，对应原型 mx1-mx5 */
function heatClass(value: number, max: number) {
  const ratio = value / max
  if (ratio > 0.8) return 'bg-primary text-primary-foreground'
  if (ratio > 0.6) return 'bg-primary/70 text-primary-foreground'
  if (ratio > 0.4) return 'bg-primary/40 text-primary-foreground'
  if (ratio > 0.2) return 'bg-primary/20 text-foreground'
  return 'bg-primary/10 text-foreground'
}

export function SentimentProduct({ sample }: { sample: boolean }) {
  const query = useQuery({
    queryKey: ['sentiments', 'dashboard-product', sample],
    queryFn: () => sentimentDashboardApi.product(sample),
    staleTime: 60_000,
  })
  const data = query.data
  if (!data) return <div className="h-[600px] animate-pulse rounded-[14px] bg-muted" />

  const maxMatrix = Math.max(...data.matrix.rows.flatMap(row => row.values))
  const diagnosis = data.diagnosis

  return (
    <div className="flex flex-col gap-3">
      {/* PAGE HEAD */}
      <div className="flex flex-wrap items-end gap-3.5">
        <h1 className="text-[19px] font-bold tracking-[-0.2px]">基金产品舆情</h1>
        <div className="flex items-center gap-1.5 pb-0.5 text-xs text-ink-tertiary">
          48 只在售产品
          <i className="h-2.5 w-px bg-border" aria-hidden />
          产品相关声量 2,846 条
          <i className="h-2.5 w-px bg-border" aria-hidden />
          更新于 19:48
        </div>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => pendingFeature('按分组查看')}
            className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
          >
            按分组查看
          </button>
          <button
            type="button"
            onClick={() => pendingFeature('生成产品舆情日报')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-[12.5px] font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/92"
          >
            <Sparkles size={14} aria-hidden />
            生成产品舆情日报
          </button>
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 xl:grid-cols-5">
        {data.kpis.map(kpi => <KpiCard key={kpi.label} {...kpi} />)}
      </div>

      {/* 清单 + 诊断 */}
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_372px]">
        <SectionCard
          title="产品舆情清单"
          actions={
            <button type="button" onClick={() => pendingFeature('按声量排序')} className="flex items-center gap-0.5 text-[11.5px] text-ink-tertiary transition-colors hover:text-primary">
              按声量排序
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
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-subtle">
                  {['产品', '声量', '情感结构', '负面率', '24h', '状态', ''].map((head, index) => (
                    <th
                      key={head + index}
                      className={cn(
                        'px-3 py-2 text-[10.5px] font-semibold tracking-wide whitespace-nowrap text-ink-tertiary',
                        index === 0 && 'pl-4',
                        index === 6 && 'pr-4',
                      )}
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map(row => <ProductTableRow key={row.code} row={row} onDiagnose={() => pendingFeature(`${row.name} 诊断`)} />)}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={() => pendingFeature('全部产品')}
            className="w-full border-t border-border py-2.5 text-center text-[11.5px] font-medium text-primary transition-colors hover:bg-primary/[0.03]"
          >
            查看其余 38 只产品
          </button>
        </SectionCard>

        {/* 诊断卡 */}
        <section className="flex flex-col overflow-hidden rounded-[14px] border border-border bg-card pb-3.5 shadow-sm">
          <header className="flex items-start gap-2 border-b border-border px-4 pt-3.5 pb-2.5">
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold tracking-[-0.2px]">{diagnosis.name}</h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-ink-tertiary">
                <Chip label={diagnosis.status} tone={STATUS_TONE[diagnosis.status]} />
                <span>{diagnosis.code} · {diagnosis.type}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => pendingFeature('切换产品')}
              className="ml-auto inline-flex h-6.5 shrink-0 items-center rounded-md border border-border bg-card px-2.5 text-[11.5px] font-semibold text-ink-secondary transition-colors hover:text-foreground"
            >
              切换产品
            </button>
          </header>

          <div className="grid grid-cols-3 gap-2 px-4 pt-2.5">
            {diagnosis.metrics.map(metric => (
              <div key={metric.label} className="rounded-lg bg-muted/60 px-2 py-1.5">
                <div className="text-[10.5px] text-ink-tertiary">{metric.label}</div>
                <div className={cn('mt-0.5 text-sm font-bold tabular-nums', metric.tone === 'neg' && 'text-destructive', metric.tone === 'pos' && 'text-positive')}>
                  {metric.value}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 px-4 pt-2.5 pb-1 text-[10.5px] text-ink-tertiary">
            <span className="flex items-center gap-1"><i className="h-0.5 w-2.5 rounded bg-primary" aria-hidden />单位净值</span>
            <span className="flex items-center gap-1"><i className="h-0.5 w-2.5 rounded bg-destructive" aria-hidden />负面声量</span>
            <span className="ml-auto">近 7 日</span>
          </div>
          <div className="px-3">
            <DualLineChart a={diagnosis.navPoints} b={diagnosis.negativePoints} />
          </div>

          <p className="mx-4 mt-1 rounded-lg bg-muted/60 px-2.5 py-2 text-[11px] leading-relaxed text-foreground/80">
            {diagnosis.insight}
          </p>

          <div className="mt-2 flex items-center gap-1.5 px-4 text-[11px] font-bold text-ink-secondary">
            高频议题
            <span className="ml-auto text-[10px] font-normal text-ink-tertiary">近 7 日 · 语义聚类</span>
          </div>
          <div className="mt-1 space-y-1 px-4">
            {diagnosis.issues.map(issue => (
              <div key={issue.name} className="flex items-center gap-2 text-[11.5px]">
                <span className="w-28 shrink-0 truncate text-foreground/85">{issue.name}</span>
                <span className="h-1 flex-1 overflow-hidden rounded-sm bg-muted">
                  <i className="block h-full rounded-sm bg-primary/70" style={{ width: `${issue.pct * 2.4}%` }} aria-hidden />
                </span>
                <span className="w-8 text-right text-[10.5px] text-ink-tertiary tabular-nums">{issue.pct}%</span>
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-1.5 px-4 text-[11px] font-bold text-ink-secondary">
            代表性言论
            <span className="ml-auto text-[10px] font-normal text-ink-tertiary">按影响力排序</span>
          </div>
          <div className="mt-1 space-y-1.5 px-4">
            {diagnosis.quotes.map(quote => (
              <blockquote key={quote.text} className="rounded-r-[7px] border-l-2 border-border bg-surface-subtle px-2.5 py-2 text-[11px] leading-relaxed text-foreground/80">
                <div className="mb-1 flex items-center gap-1.5 text-[9.5px] text-ink-tertiary">
                  <span className="rounded bg-muted px-1 py-0.5">{quote.platform}</span>
                  {quote.meta}
                </div>
                {quote.text}
              </blockquote>
            ))}
          </div>

          <div className="mx-4 mt-2 rounded-[9px] border border-primary/15 bg-linear-to-r from-primary/[0.04] to-card px-3 py-2.5 text-[11px] leading-relaxed text-foreground/80">
            <b className="font-bold text-primary">AI 处置建议</b>：{diagnosis.aiSuggestion}
          </div>
        </section>
      </div>

      {/* 矩阵 + 素材 */}
      <div className="grid gap-3 xl:grid-cols-2">
        <SectionCard title="垂类社区讨论热度" meta="有实盘持仓用户的讨论 · 帖数">
          <div className="overflow-x-auto p-4">
            <table className="w-full border-separate border-spacing-[3px] text-center">
              <thead>
                <tr>
                  <th className="px-1 py-0.5 text-left text-[10px] font-semibold text-ink-tertiary">产品</th>
                  {data.matrix.platforms.map(platform => (
                    <th key={platform} className="px-1 py-0.5 text-[10px] font-semibold text-ink-tertiary">{platform}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.matrix.rows.map(row => (
                  <tr key={row.name}>
                    <td className="px-0 py-1.5 text-left text-[11.5px] font-semibold whitespace-nowrap">{row.name}</td>
                    {row.values.map((value, index) => (
                      <td key={index} className={cn('rounded-[5px] px-1 py-1.5 text-[10.5px] font-semibold tabular-nums', heatClass(value, maxMatrix))}>
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="陪伴素材库"
          actions={<span className="text-[11.5px] text-ink-tertiary">缺口 4 篇 · AI 生成</span>}
        >
          {data.materials.map(material => (
            <div key={material.title} className="flex items-start gap-2.5 border-b border-border px-4 py-2.5 last:border-b-0 hover:bg-primary/[0.02]">
              <FileText size={15} className="mt-0.5 shrink-0 text-ink-tertiary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-[12.5px] leading-snug font-semibold">{material.title}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {material.chips.map(chip => <Chip key={chip.label} label={chip.label} />)}
                  <Chip label={material.state} tone={material.state === '已生成' ? 'pos' : material.state === '待审核' ? 'warn' : 'plain'} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => pendingFeature(material.state === '已生成' ? '查看素材' : '生成素材')}
                className={cn(
                  'inline-flex h-6.5 shrink-0 items-center rounded-md px-2.5 text-[11.5px] font-semibold',
                  material.state === '已生成'
                    ? 'border border-border bg-card text-ink-secondary hover:text-foreground'
                    : 'bg-primary text-primary-foreground hover:bg-primary/92',
                )}
              >
                {material.state === '已生成' ? '查看' : '生成'}
              </button>
            </div>
          ))}
        </SectionCard>
      </div>
    </div>
  )
}

function ProductTableRow({ row, onDiagnose }: { row: ProductRow; onDiagnose: () => void }) {
  const total = row.positive + row.neutral + row.negative || 1
  return (
    <tr className="border-b border-border last:border-b-0 hover:bg-primary/[0.02]">
      <td className="py-2.5 pr-3 pl-4">
        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold">
          {row.name}
          <span className="text-[10.5px] font-normal text-ink-tertiary tabular-nums">{row.code}</span>
        </div>
        <div className="text-[10px] text-ink-tertiary">{row.type} · 规模 {row.scale}</div>
      </td>
      <td className="px-3 py-2.5 text-xs font-bold tabular-nums">{row.volume}</td>
      <td className="px-3 py-2.5">
        <SentimentBar
          positive={(row.positive / total) * 100}
          neutral={(row.neutral / total) * 100}
          negative={(row.negative / total) * 100}
          className="h-1 w-[88px]"
        />
        <div className="mt-1 text-[10px] text-ink-tertiary tabular-nums">正 {row.positive} · 中 {row.neutral} · 负 {row.negative}</div>
      </td>
      <td className={cn('px-3 py-2.5 text-xs font-semibold tabular-nums', Number(row.negativeRate) > 30 ? 'text-destructive' : 'text-foreground')}>
        {row.negativeRate}%
      </td>
      <td className={cn('px-3 py-2.5 text-[10.5px] font-semibold whitespace-nowrap tabular-nums', row.changeDir === 'down' ? 'text-ink-secondary' : 'text-ink-secondary')}>
        {row.changeDir === 'up' ? `▲ ${row.change}%` : row.changeDir === 'down' ? `▼ ${row.change}%` : '— 0%'}
      </td>
      <td className="px-3 py-2.5">
        <Chip label={row.status} tone={STATUS_TONE[row.status]} />
      </td>
      <td className="py-2.5 pr-4 pl-3 text-right">
        <button
          type="button"
          onClick={onDiagnose}
          className="inline-flex h-6.5 items-center rounded-md border border-border bg-card px-2.5 text-[11.5px] font-semibold whitespace-nowrap text-ink-secondary transition-colors hover:text-foreground"
        >
          诊断
        </button>
      </td>
    </tr>
  )
}
