import { useMemo, useState, type ReactNode } from 'react'
import { fundManagers, ManagerDetails } from './fund-manager'
import { DataPlaceholder } from '@/components/data-state'
import { PriceChange } from '@/components/price-change'
import { weightedBehavior } from '@/lib/holder-behavior'
import { EMPTY } from '@/lib/format'
import type { Dossier, DossierCharts, NavSeries } from '@/lib/product-api'
import { boardTagNames, disclosureDate, sourceText, type FundResearch } from '@/lib/fund-research'
import { DetailTable, Facts, ResearchPanel, SourceLink, measure } from './fund-detail-ui'
import { AssetDistribution, IndustryDistribution } from './fund-allocation'
import { FundPortfolioPanel } from './fund-investment-panels'
import { FundStructurePanel } from './fund-holder-insights'
import { FundHolderBuyChart, useHolderBuyPoints } from './fund-holder-buy-chart'

const twoColumns = 'grid min-w-0 items-start gap-4 xl:grid-cols-2'
const methods: Record<string, string> = { OPEN_APPLY: '开放申购', OPEN_REDEEM: '开放赎回', CLOSED: '封闭运作', OPEN: '开放式' }
const rangeText = (start?: string | null, end?: string | null) => <>
  <time className="whitespace-nowrap">{disclosureDate(start) || '起日未披露'}</time> 至 <time className="whitespace-nowrap">{disclosureDate(end) || '止日未披露'}</time>
</>
function status(closed?: boolean) { return closed == null ? '未披露' : closed ? '暂停' : '开放' }

function ProfileSection({ title, detail, children }: { title: string; detail?: ReactNode; children: ReactNode }) {
  return <section className="grid min-w-0 gap-3 border-b border-border py-5 first:pt-2 last:border-0 lg:grid-cols-[minmax(9rem,0.8fr)_minmax(0,4fr)] lg:gap-8">
    <header><h2 className="text-lg font-semibold tracking-tight sm:text-xl">{title}</h2>{detail && <aside className="mt-2 text-sm text-muted-foreground">{detail}</aside>}</header>
    <section className="min-w-0">{children}</section>
  </section>
}

export function ProfilePanels({ dossier, charts, research }: { dossier: Dossier; charts?: DossierCharts; research?: FundResearch }) {
  const f = research?.facts, profile = charts?.profile
  const identity = f?.identity, issue = f?.issue, buy = f?.purchase
  const managers = fundManagers(research, profile)
  const blocks = f?.tradeNotes ?? []
  const lock = blocks.find(b => /锁定|封闭|持有期/.test(b.title ?? ''))
  const groups = [f?.classification.afterClassifyL0Name, f?.classification.afterClassifyL1Name, f?.classification.afterClassifyL2ToCName].filter(Boolean)
  const redeemUnit = issue?.redeemCycleUnitMsg
  const cycle = redeemUnit && redeemUnit !== '--' ? [issue?.redeemCycle, redeemUnit].filter(v => v != null).join('') : null
  return <article aria-label="档案与交易资料" className="min-w-0 bg-popover p-3 sm:p-5 xl:p-6">
    <ProfileSection title="基金档案" detail={identity?.profilePdf && <SourceLink url={identity.profilePdf}>产品资料 PDF</SourceLink>}>
        <Facts wide entries={[
          ['基金代码', dossier.code], ['基金简称', dossier.name], ['基金全称', identity?.fullName || profile?.fullName],
          ['基金类型', identity?.fundTypeName || dossier.fundType], ['风险等级', issue?.riskEvaluationName || profile?.riskLevel],
          ['5A 分类', groups.join(' / ')], ['管理公司', identity?.companyName || dossier.company], ['托管人', identity?.trusteeName],
          ['成立日期', disclosureDate(identity?.establishmentDate || profile?.established)], ['5A 对应指数', f?.classification.benchmarkIndexName],
          ...(boardTagNames(research, 'featureTags').length ? [['特色亮点', boardTagNames(research, 'featureTags').join('、')] as [string, ReactNode]] : []),
        ]}/>
        <section className="mt-5 border-t border-border pt-4"><h3 className="mb-1 text-sm font-semibold">业绩比较基准</h3>
          <p className="text-sm leading-relaxed">{profile?.benchmark || '未披露'}</p></section>
    </ProfileSection>
    <ProfileSection title="基金经理">
      <ManagerDetails managers={managers}/>
    </ProfileSection>
    <ProfileSection title="发行与交易规则" detail={charts?.captureDate && '披露于 ' + charts.captureDate}>
        <Facts wide entries={[
          ['发行日期', issue?.issueStartDate || issue?.issueEndDate ? rangeText(issue.issueStartDate, issue.issueEndDate) : null],
          ['募集日期', issue?.raiseStartDate || issue?.raiseEndDate ? rangeText(issue.raiseStartDate, issue.raiseEndDate) : null],
          ['运作方式', issue?.operationMethodLabel?.map(v => methods[v] || v).join('、')], ['封闭或锁定周期', research?.platform.closedCycleText || lock?.title || (issue?.lockInPeriodFlag == null ? null : issue.lockInPeriodFlag ? '有锁定期，期限未披露' : '无锁定期')],
          ['申购状态', status(f?.tradeStatus.closeBuy)], ['赎回状态', status(f?.tradeStatus.closeSell)],
          ['申购费率', sourceText(buy?.ratioText) || measure(buy?.ratio, 2, '%')], ['费率折扣', buy?.isRatioDiscount === false ? '无折扣' : buy?.isRatioDiscount && buy.ratioDiscountDisplay ? buy.ratioDiscountDisplay + ' 折' : null],
          ['赎回周期', cycle || (issue?.redeemCycle == null ? null : '原值 ' + issue.redeemCycle + '（单位未披露）')],
          ['赎回费率', blocks.filter(b => /赎回|卖出/.test(b.title || '')).map(b => sourceText(b.desc)).join('、') || null],
          ['管理费率', measure(profile?.managementFeePct, 2, '%')], ['托管费率', measure(profile?.custodyFeePct, 2, '%')],
          ['销售服务费率', measure(profile?.salesServiceFeePct, 2, '%')],
        ]}/>
        <ol aria-label="购买与份额确认" className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-4">
          {([['购买日', buy?.purchaseDate], ['份额确认日', buy?.shareConfirmDate], ['收益起算日', buy?.purchaseProfitDate]] as const).map(([label, v]) =>
            <li key={label} className="border-t-2 border-primary/40 pt-2"><small className="text-(--ink-secondary)">{label}</small>
              <p className="mt-1 text-sm font-medium">{v || '未披露'}</p></li>)}
        </ol>
    </ProfileSection>
  </article>
}

export function PortfolioPanels({ charts, research }: { charts?: DossierCharts; research?: FundResearch }) {
  const dates = [...new Set([...(research?.assetAllocations ?? []).map(r => r.reportDate), ...(charts?.stockHoldings ?? []).map(r => r.reportDate),
    ...(charts?.industries ?? []).map(r => r.reportDate), research?.platform.stockReport?.reportDate, research?.platform.industryReport?.reportDate].filter((d): d is string => !!d))].sort().reverse()
  const [picked, setReport] = useState<string>()
  const report = picked && dates.includes(picked) ? picked : dates[0] ?? ''
  const columns = 'grid min-w-0 items-start gap-4 lg:grid-cols-2 lg:gap-6'
  const surface = 'min-w-0 rounded-xl border border-border bg-popover px-3 py-4 sm:px-5'
  return <>
    <header className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold tracking-tight">规模与持仓</h2>
      {dates.length > 0 && <fieldset aria-label="持仓报告期" className="flex max-w-full gap-1 overflow-x-auto">{dates.map(d => <button key={d} type="button" aria-pressed={d === report} onClick={() => setReport(d)}
        className="figure min-h-10 shrink-0 rounded-lg px-2.5 text-sm text-(--ink-secondary) hover:bg-foreground/4 aria-pressed:bg-primary/9 aria-pressed:font-semibold aria-pressed:text-primary">{d}</button>)}</fieldset>}
    </header>
    <div className={columns}>
      <section aria-label="资产与行业配置" className={surface + ' grid gap-4'}>
        <AssetDistribution research={research} report={report}/>
        <section className="border-t border-border pt-4"><IndustryDistribution charts={charts} research={research} report={report}/></section>
      </section>
      <FundStructurePanel charts={charts}/>
    </div>
    <div className={columns}>
      <section className={surface}><FundPortfolioPanel charts={charts} research={research} report={report}/></section>
      <section className={surface + ' grid gap-4'}>
        <ResearchPanel plain title="历次披露规模"><DetailTable title="披露规模" columns={['报告期', '基金规模（元）', '规模变动']} align={[1]}
          rows={(research?.scaleQuarters ?? []).map(r => ({ key: r.date, cells: [r.date, measure(r.amountYuan, 2), r.changeText] }))}/></ResearchPanel>
        <ResearchPanel plain title="历次持有人结构"><DetailTable title="持有人结构" columns={['披露期', '个人份额（份）', '个人占比', '机构份额（份）', '机构占比']} align={[1,2,3,4]}
          rows={(research?.investors ?? []).map((r, i) => ({ key: String(i), cells: [r.holderDate,
            r.personalShares != null ? measure(r.personalShares, 2) : r.personalSharesText,
            measure(r.personalPct, 2, '%'), r.institutionShares != null ? measure(r.institutionShares, 2) : r.institutionSharesText,
            measure(r.institutionPct, 2, '%')] }))}/></ResearchPanel>
      </section>
    </div>
  </>
}

export function BehaviorPanels({ charts, nav }: { charts?: DossierCharts; nav?: NavSeries }) {
  const [negative, setNegative] = useState(false)
  const data = useMemo(() => charts && { ...charts, behavior: charts.behavior.filter(g => g.count !== 0) }, [charts])
  const curve = useHolderBuyPoints(data, negative, '', nav)
  const days = weightedBehavior(curve.selected, 'holdDays')
  const trades = weightedBehavior(curve.selected, 'tradeFreq')
  const sign = negative ? '负收益用户' : '正收益用户'
  const groups = curve.selected
  const sequence = groups.flatMap(g => [...new Set(g.buyPoints)].map(date => ({ id: g.index + '-' + date, group: g.label, date })))
    .sort((a,b) => a.date.localeCompare(b.date))
  const navDates = [...curve.nav.keys()].sort()
  const from = navDates[0], end = navDates.at(-1)
  return <ResearchPanel title="持有人行为" meta={charts?.holderBuckets[0]?.date} actions={<fieldset aria-label="持有人收益类型" className="flex w-fit rounded-lg bg-foreground/4 p-1">
      {[true, false].map(v => <button type="button" key={String(v)} aria-pressed={v === negative} onClick={() => setNegative(v)}
        className="min-h-10 rounded-md px-3 text-sm font-medium text-(--ink-secondary) transition-colors aria-pressed:bg-popover aria-pressed:text-primary aria-pressed:shadow-sm">{v ? '负' : '正'}收益用户</button>)}
    </fieldset>}>
    <section className="grid min-w-0 items-start gap-4 border-t border-border py-4 sm:gap-6 lg:grid-cols-[minmax(12rem,0.7fr)_minmax(0,3fr)]">
      <section className="min-w-0 bg-primary/4 p-3 sm:p-4">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-5">
          {([['平均持有时长', measure(days, 0), '天'], ['年交易次数', measure(trades, 2), '次']] as const).map(([label, value, unit]) => <section key={label}>
            <dt className="text-sm text-(--ink-secondary)">{label}</dt><dd className="figure mt-1 text-2xl font-semibold sm:text-3xl">{value}{value !== EMPTY && <small className="ml-1 text-sm font-medium">{unit}</small>}</dd>
          </section>)}
        </dl>
        <details className="mt-3 text-xs text-muted-foreground"><summary className="w-fit cursor-pointer py-1.5">统计口径</summary>
          <p className="mt-1 leading-relaxed">平均值按各收益区间的持有人人数加权。买点来自有持有人的区间，同一天合并标记。</p></details>
      </section>
      <section className="min-w-0"><header className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold">买入点分布</h3><small className="text-(--ink-secondary)">单位净值（元）{from && end && ' · ' + from + ' 至 ' + end}</small>
      </header><p className="mb-3 flex items-center gap-2 text-sm text-(--ink-secondary)"><i aria-hidden className="size-2 rounded-full bg-positive"/>{sign}的集中买入时点 · {curve.dates.length} 个</p>
        <FundHolderBuyChart data={curve} height={250}/>
      </section>
    </section>
    <details className="mt-4 border-t border-border"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium text-primary">
      查看收益区间与买点明细 <small className="text-muted-foreground">{groups.length} 个区间 · {sequence.length} 条买点</small>
    </summary><section className={twoColumns}>
      <DetailTable title="持有人分组" columns={['收益区间', '平均持有时长', '年交易次数', '买点数']} align={[1,2,3]} rows={groups.map(g => ({ key: String(g.index), cells: [g.label, measure(g.holdDays, 1, ' 天'), measure(g.tradeFreq, 2, ' 次'), new Set(g.buyPoints).size] }))}/>
      <DetailTable title="分组买点" columns={['买点日期', '收益分组', '单位净值', '披露累计收益']} align={[2,3]} rows={sequence.map(s => ({ key: s.id, cells: [<time dateTime={s.date} className="whitespace-nowrap">{s.date}</time>, s.group, measure(curve.nav.get(s.date), 4), <PriceChange value={curve.published.get(s.date)}/>] }))} pageSize={6}/>
    </section></details>
  </ResearchPanel>
}

export function ChannelSources({ research, charts }: { research?: FundResearch; charts?: DossierCharts }) {
  const platform = research?.platform, shop = research?.facts.shop
  const transactions = charts?.operatingMeta?.attention?.tradeUserCnt
  const names: Record<string,string> = { INST_CONTENT_MANAGER_QA_CARD: '基金经理问答', INST_CONTENT_EXPERT_EXPLAIN_CARD: '专家解读' }
  const entries = platform?.cardCodes?.split(',').filter(Boolean) ?? []
  return <section aria-label="渠道内容来源" className="mb-4 border-b border-border pb-4">
    {research?.platformDate && <p className="mb-3 text-xs text-(--ink-secondary)">蚂蚁财富 · {research.platformDate}</p>}
    <Facts entries={[
      ['平台精选', platform?.selectedItems?.length ? <ul>{platform.selectedItems.map((item, i) => <li key={i}><SourceLink url={item.url}>{sourceText(item.title || item.name || item.desc) || '查看精选内容'}</SourceLink></li>)}</ul>
        : platform?.PLATFORM_SELECTED === 'empty' ? '本次无精选条目' : platform?.PLATFORM_SELECTED === 'present' ? '已披露，详见采集字段' : null],
      ['蚂蚁理财金选', platform?.isGoldFund === 'true' ? '已入选' : platform?.isGoldFund === 'false' ? '未入选' : null],
      ...(transactions != null ? [['交易人数', measure(transactions, 0, ' 人')] as [string, string]] : []),
      ['机构内容入口', entries.length ? <SourceLink url={shop?.shopUrl}>{entries.map(c => names[c] || c).join('、')}</SourceLink> : null],
    ]}/>
  </section>
}

export function OtherDisclosures({ research, charts }: { research?: FundResearch; charts?: DossierCharts }) {
  const p = research?.platform, dividends = charts?.dividends ?? []
  return <section className={twoColumns}>
    <ResearchPanel title="分红记录">{dividends.length ? <DetailTable title="分红" columns={['分红日期', '除息日', '每十份分红（元）']} align={[2]}
      rows={dividends.map((d, i) => ({ key: String(i), cells: [d.date, d.exDate, measure(d.perTen, 4)] }))}/> :
      <DataPlaceholder size="compact" title={p?.empty === 'true' ? '本次分红披露为空' : '暂无分红披露'}/>}</ResearchPanel>
    <ResearchPanel title="估值与网格策略" meta={research?.platformDate}>
      <Facts entries={[[ '基金估值', p?.estimateOffLineText ], ...((p?.grid ?? []).flatMap(g => [
        ['网格策略场景', g.sceneCode], ['业务状态', g.bizSuccess === 'false' ? '未成功（false）' : g.bizSuccess === 'true' ? '成功（true）' : EMPTY],
      ] as [string,string | null | undefined][]))]}/>
      {!p?.grid.length && <p className="mt-3 text-sm text-(--ink-secondary)">暂无网格策略披露</p>}
    </ResearchPanel>
  </section>
}
