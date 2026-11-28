import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, ExternalLink, Info } from 'lucide-react'
import { ColumnDistribution, DistributionBar } from '@/components/charts'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { RiskBadge, Token } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, ModalHeader } from '@/components/ui/dialog'
import { Tooltip } from '@/components/ui/tooltip'
import {
  boardNames, evaluationNumber, evaluationPct, evaluationScore, mainAge, privateBand, privateRate,
  type CreatorEvaluation, type EvaluationBenchmark, type EvaluationCatalog, type RiskLevel,
} from '@/lib/creator-evaluation'
import { CREATOR_RISK_LABELS } from '@/lib/creator-labels'
import { EMPTY } from '@/lib/format'
import { sentimentApi } from '@/lib/sentiment-api'
import { session } from '@/lib/session'
import './creator-evaluation.css'

export const CREATOR_RISK_SECTION = 'creator-evaluation-risk'
const MISSING = '暂未维护'
const chartColors = ['oklch(0.51 0.21 258)', 'oklch(0.64 0.15 253)', 'oklch(0.75 0.105 250)', 'oklch(0.90 0.027 251)']

export function CreatorRiskLevel({ level, onOpen }: { level: RiskLevel | null | undefined; onOpen?: () => void }) {
  const badge = level ? <RiskBadge level={level} label={CREATOR_RISK_LABELS[level]} /> : <Token size="sm" variant="muted" label={MISSING} />
  return onOpen ? <button type="button" className="ce-risk-link" aria-label={level ? CREATOR_RISK_LABELS[level] + '，查看风险评估' : '查看风险评估'}
    onClick={onOpen}>{badge}</button> : badge
}

function Card({ title, source, updated, className, id, children }: {
  title: string; source: string; updated?: string | null; className?: string; id?: string; children: ReactNode
}) {
  return <article id={id} tabIndex={id ? -1 : undefined} className={'ce-card ' + (className ?? '')}>
    <header className="ce-header">
      <h2>{title}</h2>
      <span>{source}{updated && <time dateTime={updated}> · {updated.slice(0, 10)}</time>}</span>
    </header>
    {children}
  </article>
}

function Note({ text }: { text: string }) {
  return <Tooltip content={text}><button type="button" className="ce-help" aria-label={text}><Info size={14} /></button></Tooltip>
}

function Meter({ value }: { value: number }) {
  return <span className="ce-meter" aria-hidden><span style={{ width: Math.min(100, Math.max(0, value)) + '%' }} /></span>
}

function IntentAndPerformance({ evaluation, catalog }: { evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog }) {
  const analytics = evaluation?.analytics
  const boardLabels = boardNames(catalog)
  const intents = new Set(evaluation?.manual?.intentBoards ?? [])
  const profits = new Map(analytics?.boards.map(board => [board.code, board]))
  const boardCodes = [...new Set([...profits.keys(), ...intents])]
    .sort((a, b) => Number(profits.has(b) && intents.has(b)) - Number(profits.has(a) && intents.has(a)))
  const byType = analytics?.fundTypes ?? []
  const shares = byType.map((type, index) => ({
    title: type.label, color: chartColors[index], value: evaluationNumber(type.pct) ?? 0,
  }))
  const remaining = Math.round((100 - shares.reduce((sum, row) => sum + row.value, 0)) * 100) / 100
  const distribution = shares.length && remaining > 0 ? [...shares, {
    title: '其余及未归类', color: chartColors[3], value: remaining,
  }] : shares
  const age = evaluation?.intentUpdatedOn ? Date.now() - Date.parse(evaluation.intentUpdatedOn + 'T00:00:00+08:00') : 0
  const stale = age >= 91 * 86400000
  const weeks = analytics?.weeks.map(week => ({ label: '自 ' + week.start + ' 起', value: week.count })) ?? []
  const observed = weeks.some(week => week.value != null)
  const newest = [evaluation?.intentUpdatedOn, analytics?.holdingsOn, analytics?.frequencyOn]
    .filter((date): date is string => Boolean(date)).sort().at(-1)
  const pctLabel = (value: number) => evaluationPct(value, 2)
  return <Card title="实盘业绩与看好板块" source="算法 + 运营" updated={newest} className="ce-wide">
    <section className="ce-section">
      <div className="ce-subhead"><h3>持仓更新频率</h3>
        <Note text="以同一来源完整持仓快照的标的新增和退出统计。每周至少有一组可比快照才纳入周均。周均 1 次及以上为高频，0.25 次及以上为中频。" />
        <span className="ce-submeta">近 12 周</span>
      </div>
      <div className="ce-frequency">
        <div><strong>{analytics?.frequency ?? '观测不足'}</strong>
          {analytics?.averageWeekly != null && <small>周均 {evaluationScore(analytics.averageWeekly)} 次</small>}</div>
        {observed && <ColumnDistribution items={weeks} label="近 12 周持仓更新次数" max={Math.max(...weeks.map(week => week.value ?? 0))}
          formatValue={value => value + ' 次'} />}
      </div>
    </section>
    <section className="ce-section">
      <div className="ce-subhead"><h3>主要收益基金品类</h3>
        <Note text="最近一期持仓已披露的正收益贡献占比。未披露收益、未持仓基金及亏损项不纳入正收益分母。" />
        {analytics?.holdingsOn && <time className="ce-submeta" dateTime={analytics.holdingsOn}>{analytics.holdingsOn}</time>}
      </div>
      {distribution.length ? <>
        <DistributionBar label="主要收益基金品类占比" segments={distribution} formatValue={pctLabel} />
        <ul className="ce-legend">{distribution.map(row => <li key={row.title}>
          <i aria-hidden style={{ backgroundColor: row.color }} />{row.title}<b>{pctLabel(row.value)}</b>
        </li>)}</ul>
      </> : <p className="ce-empty">暂无可计算数据</p>}
    </section>
    <section className="ce-section">
      <div className="ce-subhead"><h3>板块对照</h3>
        {stale && <Token size="sm" variant="amber" label="超过90天待复核" />}
        {evaluation?.intentUpdatedOn && <time className="ce-submeta" dateTime={evaluation.intentUpdatedOn}>意向更新 {evaluation.intentUpdatedOn}</time>}
      </div>
      <div className="ce-board-row ce-board-heading"><span>板块</span><span>主要收益板块</span><span>意向/看好板块</span></div>
      {boardCodes.length ? <ul className="ce-board-list">{boardCodes.map(code => {
        const contribution = profits.get(code)
        return <li className="ce-board-row" key={code}>
          <span>{boardLabels.get(code) ?? contribution?.label ?? '未匹配板块'}</span>
          {contribution ? <span className="ce-meter-cell"><Meter value={evaluationNumber(contribution.pct) ?? 0} />
            <b>{evaluationPct(contribution.pct, 2)}</b></span> : <span className="ce-empty">{EMPTY}</span>}
          <span>{intents.has(code) && contribution ? <Token size="sm" variant="blue" label="持仓重合" />
            : intents.has(code) ? <Token size="sm" variant="outline" label="看好" /> : <span className="ce-empty">{EMPTY}</span>}</span>
        </li>
      })}</ul> : <p className="ce-empty">{MISSING}</p>}
    </section>
  </Card>
}

function Ratings({ evaluation, benchmark }: { evaluation?: CreatorEvaluation; benchmark?: EvaluationBenchmark }) {
  const manual = evaluation?.manual
  const metrics = [
    { label: '商务配合度', value: evaluationNumber(manual?.cooperationScore), average: evaluationNumber(benchmark?.cooperationScore) },
    { label: '投放效果', value: evaluationNumber(manual?.campaignScore), average: evaluationNumber(benchmark?.campaignScore) },
  ]
  return <>
    {metrics.map(({ label, value, average }) => (
      <div className="ce-score" key={label}>
        <span>{label}</span>
        <span className="ce-score-track" aria-label={label + ' ' + evaluationScore(value) + '，平台可见达人均值 ' + evaluationScore(average)}>
          {value != null && <span className="ce-score-fill" style={{ width: value / 5 * 100 + '%' }} />}
          {average != null && <span aria-hidden className="ce-score-avg" style={{ left: average / 5 * 100 + '%' }} />}
        </span>
        <b>{evaluationScore(value)}</b>
        {average != null && <small>均值 {evaluationScore(average)}</small>}
      </div>
    ))}
  </>
}

const privateRanges = [{ key: 'low', label: '低 · <2%' }, { key: 'medium', label: '中 · 2%–5%' }, { key: 'high', label: '高 · >5%' }] as const

function Cooperation({ evaluation, catalog, benchmark }: {
  evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog; benchmark?: EvaluationBenchmark
}) {
  const manual = evaluation?.manual
  const band = privateBand(manual)
  const conversion = evaluationNumber(manual?.privateConversionPct)
  const marker = conversion == null ? ({ low: 16.7, medium: 50, high: 83.3 } as const)[band ?? 'low']
    : conversion < 2 ? conversion / 2 * 33.333 : conversion <= 5 ? 33.333 + (conversion - 2) / 3 * 33.333
      : 66.667 + Math.min(1, (conversion - 5) / 5) * 33.333
  return <Card title="商业合作与私域能力" source="运营维护 · 委托记录" updated={evaluation?.updatedAt}>
    <section className="ce-section">
      <div className="ce-subhead"><h3>合作评估</h3><Note text="评分满分 5.0。虚线为当前可见达人中已维护该项评分的均值。" /></div>
      <Ratings evaluation={evaluation} benchmark={benchmark} />
      {manual?.cooperationNote && <p className="ce-note">{manual.cooperationNote}</p>}
      <dl className="ce-pair">
        <div><dt>历史合作次数</dt><dd>{evaluation?.totalCooperations == null ? EMPTY : evaluation.totalCooperations + ' 次'}</dd></div>
        <div><dt>团队情况</dt><dd>{manual?.team?.type ?? MISSING}{manual?.team?.size != null && ' · ' + manual.team.size + ' 人'}</dd>
          {manual?.team?.roles && <dd className="ce-empty">{manual.team.roles}</dd>}</div>
      </dl>
    </section>
    <section className="ce-section">
      <div className="ce-subhead"><h3>私域转化率</h3></div>
      <div className="ce-private">
        <strong>{band ? privateRate(manual) : MISSING}</strong>
        {manual?.privateChannels?.length ? <span>{manual.privateChannels.join('、')}</span> : null}
      </div>
      <div className="ce-range" aria-label={band ? '私域转化率 ' + privateRate(manual) : '私域转化率暂未维护'}>
        {band && <i className="ce-range-marker" aria-hidden style={{ left: Math.min(98, Math.max(2, marker)) + '%' }} />}
        {privateRanges.map(range => <span key={range.key} data-active={range.key === band}>{range.label}</span>)}
      </div>
    </section>
    <section className="ce-section">
      <div className="ce-subhead"><h3>活动能力</h3>
        {manual?.activityRating ? <Token size="sm" variant="blue" className="ml-auto" label={'综合评级 · ' + manual.activityRating} />
          : !manual?.activities?.length && <span className="ce-submeta">{MISSING}</span>}
      </div>
      <ul className="ce-activity">
        {catalog?.enums.activities?.map(activity => {
          const available = manual?.activities?.includes(activity)
          return <li data-available={Boolean(available)} key={activity}>
            {available ? <Check size={14} aria-label="已具备" /> : <span aria-hidden>—</span>}{activity}
          </li>
        })}
      </ul>
    </section>
  </Card>
}

function Audience({ evaluation, catalog }: { evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog }) {
  const manual = evaluation?.manual
  const male = evaluationNumber(manual?.malePct)
  const ages = manual?.ageDistribution?.map(value => Number(value)) ?? []
  const primaryAge = mainAge(evaluation, catalog)
  const ageRows = catalog?.enums.ageGroups?.map((label, index) => ({ label, value: ages[index] ?? null, emphasized: primaryAge === label })) ?? []
  const regions = manual?.regions?.toSorted((a, b) => Number(b.pct) - Number(a.pct)) ?? []
  const gender = male == null ? [] : [
    { title: '男性', value: male, color: chartColors[0] },
    { title: '女性', value: 100 - male, color: 'oklch(0.75 0.12 333)' },
  ]
  return <Card title="粉丝画像" source="运营维护" updated={evaluation?.updatedAt} className="ce-wide">
    <div className="ce-audience">
      <section className="ce-section">
        <div className="ce-subhead"><h3>粉丝性别占比</h3></div>
        {gender.length ? <>
          <DistributionBar label="粉丝性别占比" segments={gender} formatValue={value => evaluationPct(value, 2)} />
          <ul className="ce-legend">{gender.map(row => <li key={row.title}>
            <i aria-hidden style={{ backgroundColor: row.color }} />{row.title}<b>{evaluationPct(row.value, 2)}</b>
          </li>)}</ul>
        </> : <p className="ce-empty">{MISSING}</p>}
      </section>
      <section className="ce-section">
        <div className="ce-subhead"><h3>粉丝专业程度</h3></div>
        <ol className="ce-levels">{catalog?.enums.audienceLevels?.map(label =>
          <li key={label} aria-current={label === manual?.audienceLevel ? 'step' : undefined}>{label}</li>)}</ol>
        {!manual?.audienceLevel && <p className="ce-empty mt-2">{MISSING}</p>}
      </section>
      <section className="ce-section">
        <div className="ce-subhead"><h3>粉丝年龄分布</h3></div>
        {ages.length ? <ColumnDistribution items={ageRows} label="粉丝年龄分布" max={100}
          formatValue={value => evaluationPct(value, 1)} showValues /> : <p className="ce-empty">{MISSING}</p>}
      </section>
      <section className="ce-section">
        <div className="ce-subhead"><h3>粉丝地域分布</h3>
          {manual?.urbanPct != null && <span className="ce-submeta">一二线 {evaluationPct(manual.urbanPct, 1)}</span>}
        </div>
        {regions.length ? <ol className="ce-regions">{regions.map((row, index) => <li key={row.name}>
          <span className="ce-empty">{index + 1}</span><span>{row.name}</span><Meter value={Number(row.pct)} />
          <b>{evaluationPct(row.pct, 2)}</b>
        </li>)}</ol> : <p className="ce-empty">{MISSING}</p>}
      </section>
    </div>
  </Card>
}

function RiskRecords({ evaluation, catalog, highlight }: {
  evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog; highlight: boolean
}) {
  const [postId, setPostId] = useState<string | null>(null)
  const accountId = session.get()?.account.id
  const post = useQuery({
    queryKey: ['sentiments', 'post-detail', accountId, 'creator', false, postId],
    queryFn: ({ signal }) => sentimentApi.postDetail(postId!, 'creator', false, signal),
    enabled: postId != null,
    retry: false,
  })
  const riskEvents = evaluation?.manual?.riskEvents?.toSorted((a, b) => b.date.localeCompare(a.date)) ?? []
  const checked = evaluation?.manual?.riskCheckedOn
  const statusNames = new Map(catalog?.riskStates?.map(state => [state.value, state.label]))
  return <Card id={CREATOR_RISK_SECTION} title="风险评估与记录" source="运营维护" updated={evaluation?.updatedAt}
    className={highlight ? 'ce-risk-highlight' : undefined}>
    <section className="ce-section">
      <div className="ce-risk-facts">
        <CreatorRiskLevel level={evaluation?.risk} />
        {riskEvents.length > 0 && <b>{riskEvents.length} 起历史风险事件</b>}
        <span>最近核查 {checked ? <time dateTime={checked}>{checked}</time> : MISSING}</span>
      </div>
    </section>
    {riskEvents.length ? <ul className="ce-events">{riskEvents.map((event, index) => <li key={event.date + ':' + index}>
      <div className="ce-event-head">
        <strong>{event.type}</strong>
        {event.severe && <Token size="sm" variant="red" label="高危事件" />}
        <time dateTime={event.date}>{event.date}</time>
      </div>
      <p>{event.description}</p>
      <div className="ce-event-result">
        <span>处理结果</span><b>{event.result ?? MISSING}</b>
        <Token size="sm" variant={event.state === 'resolved' ? 'gray' : 'amber'} label={statusNames.get(event.state) ?? event.state} />
      </div>
      {event.sentimentPostId && <Button variant="link" size="sm" label="查看关联舆情" endContent={<ExternalLink size={13} />}
        onClick={() => setPostId(event.sentimentPostId)} />}
    </li>)}</ul> : <div className="ce-risk-empty"><DataPlaceholder size="compact" title="暂无历史风险事件" /></div>}
    <Dialog open={postId != null} onOpenChange={open => { if (!open) setPostId(null) }} label="关联舆情原帖">
      <ModalHeader title="关联舆情原帖" onOpenChange={open => { if (!open) setPostId(null) }} />
      <div className="overflow-auto px-5 py-4">
        {post.isError ? <PanelFeedback title="当前舆情范围无法读取该原帖" onRetry={() => void post.refetch()} />
          : post.isPending ? <Skeleton className="h-20" />
            : <>
              {post.data?.body && <p className="text-sm whitespace-pre-wrap wrap-break-word">{post.data.body}</p>}
              {post.data?.images.map((image, index) => <img key={image} src={image} alt={'原帖配图 ' + (index + 1)} loading="lazy"
                referrerPolicy="no-referrer" className="mt-3 max-h-72 rounded object-contain" />)}
              {!post.data?.body && !post.data?.images.length && <DataPlaceholder title="暂无已采集的原帖内容" />}
            </>}
      </div>
    </Dialog>
  </Card>
}

export function CreatorEvaluationPanel({ evaluation, catalog, benchmark, highlightRisk }: {
  evaluation?: CreatorEvaluation; catalog?: EvaluationCatalog; benchmark?: EvaluationBenchmark; highlightRisk: boolean
}) {
  return <section className="ce-grid" id="creator-evaluation" aria-label="综合评估">
    <IntentAndPerformance evaluation={evaluation} catalog={catalog} />
    <Cooperation evaluation={evaluation} catalog={catalog} benchmark={benchmark} />
    <Audience evaluation={evaluation} catalog={catalog} />
    <RiskRecords evaluation={evaluation} catalog={catalog} highlight={highlightRisk} />
  </section>
}
