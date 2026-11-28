import { contentApi } from '@/lib/content-api'
import { Skeleton } from '@/components/page-skeleton'
import { Button } from '@/components/ui/button'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { TimeSeriesChart, type ChartSeries } from '@/components/charts'
import { DataPlaceholder } from '@/components/data-state'
import { FundComparePicker } from '@/components/fund-compare-picker'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, dataTableLink } from '@/components/layout/data-page'
import { PriceChange } from '@/components/price-change'
import { CompareHeader, workspaceClass, panelClass } from '@/components/compare-workspace'
import { FundCompareOperations } from './fund-compare-operations'
import { Segmented } from '@/components/segmented'
import { useCompareRows, type CompareFund } from '@/lib/compare-api'
import { useCompare } from '@/lib/compare'
import { EMPTY, num, pct, tone, tradeYuan } from '@/lib/format'
import { buildFundComparison, compareFundCodes, compareNumber, disclosedTopHoldings, etfClosePremium, holdingKey, SHARPE_MIN_DAYS, SHARPE_TRADING_DAYS, type CompareChart, type ComparePeriod } from '@/lib/fund-compare'
import { productQueries, type DossierCharts, type EtfClose, type NavSeries } from '@/lib/product-api'

const COLORS = ['var(--primary)', 'var(--chart-2)', 'var(--foreground)', 'var(--chart-4)', 'var(--muted-foreground)', 'var(--chart-5)']
const MODES: { value: CompareChart; label: string }[] = [
  { value: 'return', label: '区间收益' },
  { value: 'drawdown', label: '最大回撤' },
  { value: 'sharpe', label: '夏普比率' },
]
const views = [
  { value: 'operations', label: '平台经营' }, { value: 'content', label: '内容与达人' },
  { value: 'performance', label: '收益与风险' }, { value: 'profile', label: '资料与重仓' },
] as const

type Fund = {
  code: string; name: string; color: string; profile?: CompareFund; charts?: DossierCharts; nav?: NavSeries; etfClose?: EtfClose
}
type Row = { key?: string; label: string; cells: ReactNode[] }

function CompareTable({ label, funds, rows, notes }: { label: string; funds: readonly Fund[]; rows: readonly Row[]; notes?: readonly (string | undefined)[] }) {
  return (
    <section className="table-scroll overflow-x-auto focus-visible:outline-2 focus-visible:outline-ring" aria-label={label} tabIndex={0}>
      <table className="w-full border-collapse text-xs" aria-label={label}>
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="sticky left-0 z-10 min-w-22 bg-muted px-2 py-2 text-left font-medium sm:min-w-32">指标</th>
            {funds.map((fund, index) => (
              <th scope="col" key={fund.code} className="min-w-30 border-l border-border px-2 py-2 text-left font-medium sm:min-w-36 sm:px-3">
                <Link to="/fund/$code" params={{ code: fund.code }} className={dataTableLink}>{fund.name}</Link>
                <span className="tabular block text-xs text-ink-secondary">{notes?.[index] ?? fund.code}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key ?? row.label} className="border-t border-border/70">
              <th scope="row" className="sticky left-0 z-10 bg-card px-2 py-2.5 text-left font-normal text-muted-foreground">{row.label}</th>
              {row.cells.map((cell, index) => (
                <td key={funds[index].code} className="border-l border-border/70 px-2 py-2.5 tabular sm:px-3">{cell ?? EMPTY}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function rate(value: unknown) {
  const amount = compareNumber(value)
  return amount === null ? undefined : `${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}%`
}

function basicRows(funds: Fund[]): Row[] {
  const row = (label: string, value: (fund: Fund) => ReactNode): Row => ({ label, cells: funds.map(value) })
  return [
    row('基金公司', fund => fund.profile?.company),
    row('基金经理', fund => fund.charts?.profile?.managers),
    row('基金类型', fund => fund.profile?.type),
    row('业绩比较基准', fund => fund.charts?.profile?.benchmark),
    row('基金规模', fund => {
      const quarters = fund.charts?.scaleQuarters.filter(item => item.date && compareNumber(item.amountYuan) !== null)
      const latest = quarters?.sort((left, right) => (left.date ?? '').localeCompare(right.date ?? '')).at(-1)
      const size = compareNumber(latest?.amountYuan ?? fund.profile?.sizeYuan)
      return size === null ? undefined : <>{num(size / 1e8, 2)} 亿{latest?.date && <span className="block text-xs text-ink-secondary">{latest.date}</span>}</>
    }),
    row('最新单位净值', fund => {
      const latest = fund.nav?.points.findLast(point => (compareNumber(point.unitNav) ?? 0) > 0)
      return latest && <>{num(compareNumber(latest.unitNav), 4)}<span className="block text-xs text-ink-secondary">{latest.date}</span></>
    }),
    ...(funds.some(fund => fund.etfClose) ? [row('ETF 收盘溢折率', fund => {
      if (!fund.etfClose) return undefined
      const premium = etfClosePremium(fund.etfClose, fund.nav)
      return <>
        {premium === null ? fund.etfClose.date ? '暂无同日净值' : '暂无收盘行情' : <PriceChange value={premium} />}
        {fund.etfClose.date && <span className="block text-xs text-ink-secondary">{fund.etfClose.date}</span>}
      </>
    })] : []),
    row('成立日', fund => fund.charts?.profile?.established),
    row('管理费率', fund => rate(fund.charts?.profile?.managementFeePct)),
    row('托管费率', fund => rate(fund.charts?.profile?.custodyFeePct)),
    row('销售服务费率', fund => rate(fund.charts?.profile?.salesServiceFeePct)),
  ]
}

function Performance({ funds, pending, period, chart, onPeriod, onChart }: {
  funds: Fund[]
  pending: boolean
  period?: ComparePeriod
  chart: CompareChart
  onPeriod: (value: ComparePeriod) => void
  onChart: (value: CompareChart) => void
}) {
  const model = buildFundComparison(funds, period)
  const isSharpe = chart === 'sharpe'
  const series: ChartSeries[] = model?.funds.map((fund, index) => ({
    key: fund.code, label: funds[index].name, color: funds[index].color,
    kind: index === 0 ? chart === 'return' ? 'area' : 'baseline' : 'line',
    dashed: index > 0,
    values: chart === 'return' ? fund.returns : fund.drawdowns,
  })) ?? []
  return (
    <DataTablePanel title="业绩表现" meta={model ? isSharpe ? `截至 ${model.through}` : `${model.from} 至 ${model.through}` : undefined}
      info={isSharpe
        ? `年化夏普取各基金共同披露的日收益。无风险利率按 0% 计算，日收益均值除以样本标准差，再按每年 ${SHARPE_TRADING_DAYS} 个交易日年化。少于 ${SHARPE_MIN_DAYS} 个共同样本或波动为零时留空。`
        : '用全部基金共同披露净值的日期作为区间首尾。区间收益按累计净值相对起点计算。最大回撤按各基金区间内净值相对其此前高点计算。'}>
      {pending ? <Skeleton aria-label="正在读取对比基金净值" className="m-4 h-64" />
        : !model ? <DataPlaceholder title={funds.length < 2 ? '添加至少两只基金即可对比业绩' : '这组基金暂无足够的共同净值日'} />
          : <>
            <div className="flex flex-col gap-2 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Segmented label="业绩指标" value={chart} options={MODES} onChange={onChart} />
                {!isSharpe && <Segmented label="对比区间" value={model.period} options={model.periods} onChange={onPeriod} />}
              </div>
              {!isSharpe && <TimeSeriesChart
                points={model.dates.map(({ date }, index) => ({ time: date, value: series[0].values[index] }))}
                series={series} label={chart === 'return' ? '基金区间收益对比' : '基金回撤对比'}
                formatValue={pct} transitionKey={`${chart}:${model.period}`} zoom height={308} />}
            </div>
            {isSharpe ? <CompareTable label="各区间年化夏普比率" funds={funds} rows={model.sharpe.map(item => ({
              label: `${item.label} · ${item.days} 个样本`,
              cells: item.ratios.map(value => value === null ? undefined : num(value, 2)),
            }))} /> : <CompareTable label="同区间业绩" funds={funds} rows={[
              ...model.periods.map((item, index) => ({
                label: `${item.label}收益`,
                cells: model.funds.map(fund => <PriceChange value={fund.periodReturns[index]} />),
              })),
              { label: '所选区间最大回撤', cells: model.funds.map(({ worst }) => <><PriceChange value={worst.pct} />
                {worst.pct < 0 && <span className="tabular block text-xs text-ink-secondary">{worst.from} 至 {worst.to}</span>}</>) },
            ]} />}
          </>}
    </DataTablePanel>
  )
}

function Holdings({ funds, pending }: { funds: Fund[]; pending: boolean }) {
  const stocks = funds.map(fund => disclosedTopHoldings(fund.charts?.stockHoldings ?? []))
  const values = stocks.map(item => new Map(item.holdings.map(stock => [holdingKey(stock), stock])))
  const listed = new Map(stocks.flatMap(item => item.holdings.map(stock => [holdingKey(stock), stock.stockName] as const)))
  const rows = [...listed].map(([key, label]) => {
    const entries = values.map(fund => fund.get(key))
    return { key, label, count: entries.filter(Boolean).length, cells: entries.map(entry => rate(entry?.weightPct)) }
  }).sort((a, b) => b.count - a.count)
  return (
    <DataTablePanel title="重仓持股" info="展示各基金最新披露的前十大股票及占净值权重。每列标题下标注报告期，空值表示该股票没有可用的前十大持仓记录。">
      {pending ? <Skeleton aria-label="正在读取重仓披露" className="m-4 h-32" /> : rows.length ? <CompareTable label="各基金前十大股票" funds={funds} rows={rows}
        notes={stocks.map(stock => stock.report ?? (stock.holdings.length ? '报告期未披露' : '暂无披露'))} />
        : <DataPlaceholder title="暂无已披露的前十大股票" />}
    </DataTablePanel>
  )
}

export function FundCompare() {
  const search = useSearch({ from: '/_authenticated/fund-compare' })
  const navigate = useNavigate({ from: '/fund-compare' })
  const codes = compareFundCodes(search.codes)
  const basket = useCompare()
  const view = search.view ?? (search.chart || search.period ? 'performance' : 'operations')
  const comparison = useCompareRows('fund', codes)
  const channelQueries = useQueries({queries:codes.map(code => ({queryKey:['funds',code,'channel-evidence'],queryFn:({signal}:{signal:AbortSignal})=>contentApi.fundChannel(code,signal),enabled:view==='content'}))})
  const quotes = useQuery({...productQueries.etfCloses(codes),enabled:codes.length>0 && view==='profile'})
  const navQueries = useQueries({ queries: codes.map(code => ({...productQueries.nav(code),enabled:view==='performance' || view==='profile'})) })
  const dossierQueries = useQueries({ queries: codes.map(code => ({...productQueries.dossierCharts(code),enabled:view==='profile'})) })
  const funds = codes.map((code, index): Fund => {
    const profile = comparison.data?.funds.find(fund => fund.code === code)
    const nav = navQueries[index].data
    const charts = dossierQueries[index].data
    return {
      code, name: profile?.name ?? nav?.name ?? basket.find(item => item.kind === 'fund' && item.id === code)?.name ?? code,
      color: COLORS[index], profile, charts, nav, etfClose: quotes.data?.find(quote => quote.code === code),
    }
  })
  const update = (patch: Partial<typeof search>) => void navigate({
    search: old => ({ ...old, ...patch }), replace: true, resetScroll: false,
  })
  const setCodes = (next: string[]) => update({ codes: next.join(',') || undefined })
  const addFund = (code: string) => setCodes(compareFundCodes([...codes, code].join(',')))
  const incomplete = channelQueries.some(q => q.isError) || comparison.isError || quotes.isError || navQueries.some(query => query.isError) || dossierQueries.some(query => query.isError)
  const pendingDossier = dossierQueries.some(query => query.isPending)
  const pendingNav = navQueries.some(query => query.isPending || query.data?.refreshing && !query.data.points.length)

  return (
    <PageContent nav="/peers" title="基金对比">
      <section className={workspaceClass}>
      <CompareHeader kind="fund"><FundComparePicker selected={codes} onAdd={addFund}/></CompareHeader>
      {funds.length === 0 ? <DataPlaceholder title="添加基金开始对比" /> : (
        <div className="flex flex-col gap-4 pb-8">
          <section aria-label="已选基金" className="flex flex-wrap gap-2 rounded-2xl border border-border/75 bg-(--plaza-panel) p-3">
            {funds.map(fund => (
              <div key={fund.code} className="flex min-w-40 max-w-64 items-start gap-2 rounded-xl border border-border bg-card p-3 shadow-2xs">
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: fund.color }} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link to="/fund/$code" params={{ code: fund.code }} className={`truncate text-sm font-medium ${dataTableLink}`}>{fund.name}</Link>
                  <span className="tabular text-xs text-ink-secondary">{[fund.code, fund.profile?.company, fund.profile?.type].filter(Boolean).join(' · ')}</span>
                  {(view==='performance' || view==='profile') && <span className="text-xs text-ink-secondary">{fund.nav?.points.length ? '净值覆盖 '+fund.nav.points[0].date+' 至 '+fund.nav.points[fund.nav.points.length-1].date : '暂无可用净值区间'}</span>}
                  {fund.profile?.type && <FundComparePicker selected={codes} onAdd={addFund} category={fund.profile.type} />}
                </div>
                <Button label={`移除 ${fund.name}`} aria-label={`移除 ${fund.name}`} variant="ghost" size="sm"
                  isIconOnly icon={<X size={14} />} onClick={() => setCodes(codes.filter(code => code !== fund.code))} />
              </div>
            ))}
          </section>
          <Segmented label="基金对比视图" value={view} options={[...views]} onChange={value => update({view:value})}/>
          {incomplete && <button type="button" className="self-start text-sm text-primary" onClick={() => {
            if (comparison.isError) void comparison.refetch()
            if (quotes.isError) void quotes.refetch()
            for (const q of [...channelQueries,...navQueries,...dossierQueries]) if (q.isError) void q.refetch()
          }}>部分数据加载失败 · 重新加载</button>}
          {view === 'operations' && <FundCompareOperations funds={funds} selected={search.platform} onSelect={platform => update({platform})}/>}
          {view === 'content' && <section className={panelClass}>
                <DataTablePanel title="内容与达人" info="持有人按份额和渠道披露日展示，帖子计数来自近 30 天已采集的关联内容。">
                  <CompareTable label="内容及已观察达人" funds={funds} rows={[
                    { label: '蚂蚁财富持有人', cells: channelQueries.map((q,i) => q.data?.holders == null ? EMPTY : <Link to="/fund/$code" params={{code:funds[i].code}} hash="channel-metrics" className={dataTableLink}>{num(q.data.holders,0)} 人 · {q.data.reportDate}</Link>) },
                    { label: '近 30 天蚂蚁关联帖子', cells: channelQueries.map((q,i) => q.data?.contentVisible ? <Link to="/fund/$code" params={{code:funds[i].code}} hash="channel-evidence" className={dataTableLink}>{q.data.posts.length} 篇</Link> : EMPTY) },
                    { label: '持仓达人', cells: funds.map(({ code, profile }) => profile?.isUs ? profile.holders == null ? EMPTY : <Link to="/fund/$code/creators/$group" params={{code,group:'hold'}} search={{share:code}} className={dataTableLink}>{profile.holders} 人</Link> : profile ? '未观察' : EMPTY) },
                    { label: '近 30 天达人净买入', cells: funds.map(({ code, profile }) => {
                      if (!profile?.isUs) return profile ? '未观察' : EMPTY
                      const net = compareNumber(profile.net30)
                      return net == null ? EMPTY : <Link to="/fund/$code/ops" params={{code}} search={{share:code}} className={dataTableLink+' '+tone(net)}>{tradeYuan(net,true)}</Link>
                    }) },
                  ]} />
                </DataTablePanel>
              </section>}
              {view === 'profile' && <section id="compare-basic" className="scroll-mt-28">
                <DataTablePanel title="基本信息" meta={comparison.isPending || pendingDossier ? "正在读取资料" : undefined}
                  info={funds.some(fund => fund.etfClose) ? 'ETF 收盘溢折率为同一交易日的未复权收盘价除以单位净值，再减 1。正值为溢价，负值为折价。' : undefined}>
                  <CompareTable label="基金资料" funds={funds} rows={basicRows(funds)} />
                </DataTablePanel>
              </section>}
              {view === 'performance' && <section id="compare-performance" className="scroll-mt-28">
                <Performance funds={funds} pending={pendingNav} chart={search.chart ?? 'return'} period={search.period}
                  onChart={chart => update({ chart: chart === 'return' ? undefined : chart })}
                  onPeriod={period => update({ period })} />
              </section>}
              {view === 'profile' && <section id="compare-holdings" className="scroll-mt-28"><Holdings funds={funds} pending={pendingDossier} /></section>}
        </div>
      )}</section>
    </PageContent>
  )
}
