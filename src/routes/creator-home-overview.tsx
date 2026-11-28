import type { CreatorEvaluation } from '@/lib/creator-evaluation'
import { CreatorRiskLevel } from './creator-evaluation'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Avatar } from '@/components/ui/avatar'
import { Switch } from '@/components/ui/checkbox'
import { Dialog, ModalHeader } from '@/components/ui/dialog'
import { InfoTip } from '@/components/ui/tooltip'
import { ArrowLeftRight, BadgeCheck, Check, ChevronDown, ChevronRight, Image as ImageIcon, NotebookPen, RefreshCw, X } from 'lucide-react'
import { CreatorAssetGroups } from './creator-asset-groups'
import { beijingDate, publicHttpsUrl, useCreatorFields } from '@/lib/creator-collection'
import { AnalyticalChart, HistogramChart } from '@/components/charts'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { creatorApi, creatorKeys, type Amount, type CreatorDetail, type Holding, type Operation } from '@/lib/creator-api'
import { creatorAttributeLabel, creatorDisplayName, CREATOR_OPERATION_LABELS } from '@/lib/creator-labels'
import { COMPARE_MAX, compare, useCompare } from '@/lib/compare'
import { EMPTY, num, pct, signed, tone } from '@/lib/format'
import { operationName } from '@/lib/fund-operations'
import { requirementApi } from '@/lib/requirement-api'
import { session } from '@/lib/session'
import { operationStatus } from './creator-operation-model'

export function amount(value: Amount | null | undefined) {
  return value == null || String(value).trim() === '' || !Number.isFinite(Number(value)) ? null : Number(value)
}
function sumAmounts(values: Array<Amount | null>) {
  let cents = 0
  for (const raw of values) {
    const value = amount(raw)
    if (value == null) return null
    cents += Math.round(value * 100)
  }
  return cents / 100
}
export const money = (value: number | null) => value == null ? EMPTY : '¥' + num(value)
export const chartColors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-3)']
export function PanelTitle({ title, badge, end }: { icon?: ReactNode; title: string; badge?: ReactNode; end?: ReactNode }) {
  return <header className="cp-title"><h2>{title}</h2>{badge}{end && <aside>{end}</aside>}</header>
}
function CreatorToolbar({ profile, onlyCompany, onCompanyChange, children }: {
  profile: CreatorDetail; onlyCompany: boolean; onCompanyChange: (value: boolean) => void; children: ReactNode
}) {
  const items = useCompare()
  const added = items.some(item => item.kind === 'creator' && item.id === profile.id)
  return <nav className="cp-tools" aria-label="档案操作">
    <Switch label="只看本公司" checked={onlyCompany} onCheckedChange={onCompanyChange} size="sm" className="cp-company-switch" />
    <button type="button" className="cp-btn" disabled={!added && items.length >= COMPARE_MAX} aria-pressed={added}
      onClick={() => compare.toggle({ kind:'creator', id:profile.id, name:creatorDisplayName(profile.name,profile.id) })}>{added ? <Check/> : <ArrowLeftRight/>}{added ? '已加入对比池' : '加入对比池'}</button>
    {children}
  </nav>
}
function Metric({ title, tip, value, note, toneClass, detail }: {
  title: string; tip?: string; value: string; note?: string; toneClass?: string
  detail?: { title: string; subtitle?: string; width?: string; content: ReactNode }
}) {
  const [open, setOpen] = useState(false)
  const readout = <>
    <strong className={`cp-metric-value ${value === EMPTY ? 'cp-missing' : toneClass ?? ''}`}>{value}</strong>
    {note && <span className="cp-metric-note">{note}</span>}
  </>
  return <section className="cp-metric">
    {detail ? (
      <Dialog label={detail.title} width={detail.width} open={open} onOpenChange={setOpen} trigger={
        <button type="button" className="cp-metric-trigger" aria-label={'查看' + detail.title + '，' + value}>
          <span className="cp-metric-title">{title}</span>
          {readout}
          <ChevronRight className="cp-metric-arrow" size={17} aria-hidden="true" />
        </button>
      }>
        <ModalHeader title={detail.title} subtitle={detail.subtitle} onOpenChange={setOpen} />
        <div className="min-h-0 overflow-auto overscroll-contain">{detail.content}</div>
      </Dialog>
    ) : <div className="cp-metric-static">
      <span className="cp-metric-title">{title}{tip && <InfoTip content={tip} label={title + '口径说明'} size="xsm" />}</span>
      {readout}
    </div>}
  </section>
}

function MetricFund({ code, name }: { code: string | null; name: string | null }) {
  return code ? <DetailLink to="/fund/$code" params={{code}}>{name || code}</DetailLink> : name || '基金未披露'
}

function HoldingDetails({ rows }: { rows: Holding[] }) {
  if (!rows.length) return <DataPlaceholder title="当前范围暂无已披露持仓" />
  return <table className="cp-metric-table w-full text-left text-sm" aria-label="持仓明细">
    <thead><tr><th scope="col">基金公司</th><th scope="col">基金</th><th scope="col" className="text-right">持仓金额</th></tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row.fundCode ?? index}>
      <td>{row.company || '未披露'}</td>
      <td><MetricFund code={row.fundCode} name={row.fundName} />{row.fundCode && <small>{row.fundCode}</small>}</td>
      <td className="figure whitespace-nowrap text-right font-semibold">{money(amount(row.amount))}</td>
    </tr>)}</tbody>
  </table>
}

function OperationDetails({ rows }: { rows: Operation[] }) {
  if (!rows.length) return <DataPlaceholder title="当前范围近30天暂无已采集操作" />
  return <table className="cp-metric-table w-full text-left text-sm" aria-label="逐笔操作记录">
    <thead><tr><th scope="col">日期</th><th scope="col">操作</th><th scope="col">基金</th><th scope="col" className="text-right">金额 / 份额</th></tr></thead>
    <tbody>{rows.toSorted((a,b) => (b.date ?? '').localeCompare(a.date ?? '')).map(row => {
      const conversion = row.type === 'convert'
      const status = operationStatus(row)
      return <tr key={row.id}>
        <td className="figure"><time dateTime={row.date ?? undefined}>{row.date ?? EMPTY}</time></td>
        <td className="whitespace-nowrap"><b>{operationName(row.type)}</b>{status !== '已确认' && <small>{status}</small>}</td>
        <td>
          {conversion && <span className="me-2 text-xs text-muted-foreground">转出</span>}
          <MetricFund code={row.fundCode} name={row.fundName} />
          {conversion && <div><span className="me-2 text-xs text-muted-foreground">转入</span><MetricFund code={row.targetFundCode} name={row.targetFundName} /></div>}
        </td>
        <td className="figure whitespace-nowrap text-right">
          <b>{conversion && row.amount != null && '转出 '}{money(amount(row.amount))}</b>
          {row.shares != null && <small>{num(Number(row.shares))} 份</small>}
          {row.targetAmount != null && <small>转入 {money(amount(row.targetAmount))}</small>}
        </td>
      </tr>
    })}</tbody>
  </table>
}

function HoldingHistory({ profile, includesFund }: { profile: CreatorDetail; includesFund: (code: string) => boolean }) {
  const query = useQuery({queryKey:creatorKeys.holdingHistory(profile.id),queryFn:({signal})=>creatorApi.holdingHistory(profile.id,signal)})
  const monthly = new Map<string, { date:string; value:number|null }>()
  for (const snapshot of (query.data?.periods ?? []).toSorted((a,b)=>a.date.localeCompare(b.date))) {
    monthly.set(snapshot.date.slice(0,7),{date:snapshot.date,value:sumAmounts(snapshot.positions.filter(p=>includesFund(p.code)).map(p=>p.amount))})
  }
  if (profile.holdingDate) {
    const key = profile.holdingDate.slice(0,7)
    if (!monthly.has(key) || monthly.get(key)!.date <= profile.holdingDate) {
      monthly.set(key,{date:profile.holdingDate,value:sumAmounts(profile.holdings.map(h=>h.amount))})
    }
  }
  const end = [...monthly.values()].map(m=>m.date).sort().at(-1)
  if (!end) return <section className="cp-history"><header>仓位变动历史 <small>近6个月</small></header><DataPlaceholder size="compact" title="暂无历史快照"/></section>
  const [year,month] = end.split('-').map(Number)
  const bars = Array.from({length:6}, (_,index)=>{
    const key=new Date(Date.UTC(year,month-6+index,1)).toISOString().slice(0,7)
    return { key, ...monthly.get(key) }
  })
  const points=bars.map(b=>({time:b.key+'-01',label:b.date || b.key,value:b.value ?? null}))
  return <section className="cp-history"><header>仓位变动历史 <small>近6个月 · 观察持仓市值</small></header>
    <HistogramChart label="近六个月最近一次已观察持仓市值" data={points} height={82} positiveColor="var(--cp-blue)" formatValue={money} formatAxisValue={v=>v>=10000?num(v/10000,1)+'万':num(v,0)}/>
  </section>
}
function HoldingPoster({ profile, rows, total, onClose }: { profile:CreatorDetail; rows:Holding[]; total:number|null; onClose:()=>void }) {
  const name = creatorDisplayName(profile.name,profile.id)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const node = dialog.current
    node?.showModal()
    return ()=>node?.close()
  }, [])
  return <dialog ref={dialog} className="cp-poster" aria-label="定制化跟投海报" onCancel={onClose}><article>
    <header><small>力可天成 · 实盘持仓档案</small><button aria-label="关闭海报" onClick={onClose} autoFocus><X size={18}/></button></header>
    <h2>{name}</h2><p>观察持仓 · {profile.holdingDate || EMPTY}</p>
    <strong>{money(total)}</strong><p>已披露持仓市值</p>
    <ol>{rows.slice(0,4).map((r,i)=><li key={r.fundCode || i}>{r.fundName || r.fundCode}<b>{money(amount(r.amount))}</b></li>)}</ol>
    <footer>平台公开持仓快照，仅供机构观察。<button className="cp-btn cp-solid" onClick={()=>window.print()}>打印 / 保存海报</button></footer>
  </article></dialog>
}
function holdingSnapshot(profile: CreatorDetail, isCompanyFund: (code: string | null) => boolean) {
  const isOwn = (h:Holding) => isCompanyFund(h.fundCode)
  const rows = profile.holdings.toSorted((a,b)=>Number(isOwn(b))-Number(isOwn(a)) || (amount(b.amount) ?? 0)-(amount(a.amount) ?? 0))
  const owned = rows.filter(isOwn)
  const total = profile.holdingDate ? sumAmounts(rows.map(r=>r.amount)) : null
  const ownTotal = profile.holdingDate ? sumAmounts(owned.map(r=>r.amount)) : null
  const ratio = ownTotal != null && total && total>0 ? num(100*ownTotal/total,1)+'%' : EMPTY
  return { rows, owned, total, ratio, isOwn }
}

export function CreatorHomeOverview({ profile, onlyCompany, onCompanyChange, isCompanyFund, hasObservedOperations, evaluation, onOpenRisk }: {
  profile: CreatorDetail; onlyCompany: boolean; onCompanyChange: (value: boolean) => void
  isCompanyFund: (code: string | null) => boolean; hasObservedOperations: boolean
  evaluation?: CreatorEvaluation; onOpenRisk: () => void
}) {
  const account = session.get()?.account
  const directory = useQuery({queryKey:['requirements','suppliers',account?.id],queryFn:({signal})=>requirementApi.suppliers(signal),enabled:!!account})
  const supplier = directory.data?.find(item=>item.id==='kol-'+profile.id)
  const commissions = useQuery({queryKey:['requirements','workspace',account?.id],queryFn:({signal})=>requirementApi.workspace(signal),enabled:!!account})
  const cases = commissions.data?.filter(row=>row.request.order_brief?.assignedSupplierId==='kol-'+profile.id && row.released.length)
  const { rows, owned, total } = holdingSnapshot(profile, isCompanyFund)
  const home = useCreatorFields(profile.id, 'wealthProfileHome', '/userInfo')
  const network = useCreatorFields(profile.id, 'wealthProfileHome', '/userTr/followInfo')
  const [showPublic, setShowPublic] = useState(false)
  const follow = useCreatorFields(profile.id, 'isFollowed', '/data/follow', showPublic)
  const entries = useCreatorFields(profile.id, 'wealthFacadeEntries', '/entries', showPublic)
  const read = (key: string) => home.data?.text('/userInfo/' + key)
  const exactCount = (key: string) => network.data?.number('/userTr/followInfo/' + key)
  const count = (key: string, fallback?: string | null) => {
    const text = read(key) ?? fallback
    const number = exactCount(key) ?? amount(text)
    return number != null ? num(number, 0) : text || EMPTY
  }
  const trades = profile.footprints ?? []
  const buys = trades.filter(t=>(t.type === 'buy' || t.type === 'plan') && operationStatus(t) === '已确认')
  const plans = buys.filter(t=>t.type==='plan').length
  const name = creatorDisplayName(profile.name,profile.id)
  const mainFund=owned[0]?.fundCode ?? undefined
  const brief=[name,profile.holdingDate && '实盘快照 '+profile.holdingDate,
    owned.length>0 && '本公司持仓 '+owned.map(h=>(h.fundName || h.fundCode)+' '+money(amount(h.amount))).join('、'),
    hasObservedOperations && '截至 '+profile.footprintThrough+'，近30天确认买入及定投 '+buys.length+' 笔。'
  ].filter(Boolean).join('\n')
  const cover = publicHttpsUrl(read('backgroundUrl'))
  const description = read('description')
  const verified = read('certificated') === 'true'
  const fans = count('fansCount', profile.fans)
  const annual = onlyCompany ? null : amount(profile.performance?.profit?.value)
  const followed = follow.data?.text('/data/followed') ?? read('isFollowed')
  const navEntries = entries.data?.children('/entries') ?? []
  const profitEntry = navEntries.map(path => path + '/extraInfo/profitDetail/$json').find(path => entries.data?.children(path).length)
  const tabs = home.data?.children('/userInfo/tabsConfig') ?? []
  const operationStyle = !buys.length ? '未披露' : plans && plans < buys.length ? '定投 / 主动买入' : plans ? '定投' : '主动买入'
  const assessedRisk = evaluation ? evaluation.risk : profile.assessment?.risk
  const summary = [
    evaluation?.manual?.styles?.length ? evaluation.manual.styles.join(' · ') : null,
    evaluation?.manual?.team?.type,
    evaluation?.totalCooperations != null ? '历史合作 ' + evaluation.totalCooperations + ' 次' : null,
  ].filter(Boolean)
  const holdingNote = profile.holdingDate ? `${rows.length} 只基金 · ${profile.holdingDate}` : undefined
  return <header className="cp-hero" aria-label="达人档案">
    <section className="cp-masthead">
      <figure className="cp-avatar"><Avatar src={profile.avatarUrl || publicHttpsUrl(read('icon'))} name={name} alt={name + '的头像'} size={52} shape="circle" tooltip={false} /></figure>
      <div className="cp-name-row">
        <h1>{name}{verified && <BadgeCheck role="img" aria-label={read('authTxt') || '已认证'}><title>{read('authTxt') || '已认证'}</title></BadgeCheck>}</h1>
        <CreatorRiskLevel level={assessedRisk === 'low' || assessedRisk === 'medium' || assessedRisk === 'high' ? assessedRisk : null}
          onOpen={onOpenRisk} />
        <button type="button" aria-expanded={showPublic} aria-controls="creator-public-info" onClick={() => setShowPublic(!showPublic)}
          className="cp-disclosure cp-profile-toggle">公开档案 <ChevronDown aria-hidden/></button>
        {summary.length > 0 && <div className="cp-evaluation-meta" aria-label="达人风格、团队与历史合作">
          {summary.map(value => <span key={value}>{value}</span>)}
        </div>}
      </div>
      <CreatorToolbar profile={profile} onlyCompany={onlyCompany} onCompanyChange={onCompanyChange}>
        <Link className="cp-btn cp-solid" to="/account" search={{create:true,fund:mainFund,subject:name+' · 内容复盘'}} state={{creatorBrief:brief}}><NotebookPen/>发起内容复盘需求</Link>
      </CreatorToolbar>
    </section>
    <div className="cp-metrics" data-columns={4} role="group" aria-label="达人核心表现">
      <Metric title="粉丝数" tip="粉丝取自公开档案。" value={fans} />
      <Metric title={onlyCompany ? '本公司基金持仓' : '基金持仓'} value={money(total)} note={holdingNote}
        detail={{ title: '持仓明细', subtitle: holdingNote, content: <HoldingDetails rows={rows} /> }} />
      <Metric title="近30天确认买入" value={money(hasObservedOperations ? sumAmounts(buys.map(t => t.amount)) : null)}
        note={hasObservedOperations ? '主动买入 ' + (buys.length - plans) + ' 笔 · 定投 ' + plans + ' 笔' : '暂无已采集操作'}
        detail={{ title: '近30天操作记录', subtitle: profile.footprintThrough ? `截至 ${profile.footprintThrough} · ${trades.length} 笔` : undefined,
          width: '48rem', content: <OperationDetails rows={trades} /> }} />
      <Metric title="近一年收益率" tip="平台披露的近一年实盘收益率。" value={pct(annual)} toneClass={tone(annual)}
        note={annual == null ? undefined : profile.performanceDate ?? undefined} />
    </div>
    {showPublic && <section id="creator-public-info" className="cp-public" aria-label="公开档案详情">
      {description && <p className="cp-intro">{description}</p>}
      <dl className="cp-facts">
        {Object.entries({
          '关注': count('followingCount'), '获赞': count('popCount'), '回答数': count('answerCount'), '回答获赞': count('answerPopCount'),
          '达人类型': creatorAttributeLabel(profile.accountAttr) || profile.accountAttr || (read('talentJob') && '平台类型 ' + read('talentJob')) || EMPTY,
          '公开资料采集时间': home.source ? beijingDate(home.finishedAt, true) ?? EMPTY : EMPTY,
          '认证': read('authTxt') || (verified ? '已认证' : read('certificated') === 'false' ? '未认证' : EMPTY),
          '操作风格': operationStyle, '近30天周均操作': hasObservedOperations ? num(trades.length * 7 / 30, 1) + ' 次' : EMPTY,
          '采集账号关注状态': followed === 'true' ? '已关注' : followed === 'false' ? '未关注' : EMPTY,
          '关注时间（北京时间）': beijingDate(follow.data?.text('/data/followedTime'), true) ?? EMPTY,
        }).map(([label, value]) => <section key={label}><dt>{label}</dt><dd>{value}</dd></section>)}
      </dl>
      {tabs.some(path => home.data?.text(path + '/tabName')) && <p><b>主页栏目</b>{tabs.filter(path => home.data?.text(path + '/open') !== 'false').map(path => home.data?.text(path + '/tabName')).filter(Boolean).join(' · ')}</p>}
      {navEntries.length > 0 && <section className="cp-home-entries"><h3>主页入口</h3>
        <ul>{navEntries.map(path => {
          const title = entries.data?.text(path + '/title'), url = entries.data?.text(path + '/jumpUrl')
          const href = publicHttpsUrl(url) || (url?.startsWith('alipays://platformapi/startapp?') ? url : undefined)
          return title && <li key={path}>{href ? <a href={href} target="_blank" rel="noreferrer">{title}</a> : title}</li>
        })}</ul>
        {profitEntry && !onlyCompany && <dl className="cp-facts">
          <section><dt>主页资产摘要</dt><dd>{entries.data?.text(profitEntry + '/totalAssets') || [entries.data?.text(profitEntry + '/totalAssetWithoutUnit'), entries.data?.text(profitEntry + '/totalAssetUnit')].filter(Boolean).join('') || EMPTY}</dd></section>
          <section><dt>投资偏好</dt><dd>{entries.data?.text(profitEntry + '/investPreference') ?? EMPTY}</dd></section>
        </dl>}
      </section>}
      {cover && <a className="cp-text-action" href={cover} target="_blank" rel="noreferrer"><ImageIcon/>查看主页背景</a>}
      {[home, network, follow, entries].find(query => query.failed) && <PanelFeedback title="部分公开资料加载失败" onRetry={() => { for (const query of [home, network, follow, entries]) if (query.failed) void query.retry() }} />}
    </section>}
    {(supplier || !!cases?.length) && <aside className="cp-cooperation" aria-label="创作合作"><h2>创作合作</h2>
      {supplier && <p>{[supplier.specialty,...supplier.platforms].filter(Boolean).join(' · ') || '已开通内容接单'}</p>}
      {cases?.map(row=><Link key={row.request.id} to="/account" search={{id:row.request.id}}>本公司交付案例 · {row.request.title}</Link>)}
    </aside>}
  </header>
}

export function CreatorHoldings({ profile, isCompanyFund, onlyCompany, refresh, refreshing }: {
  profile: CreatorDetail; isCompanyFund: (code: string | null) => boolean; onlyCompany: boolean; refresh: () => void; refreshing: boolean
}) {
  const account = session.get()?.account
  const { rows, total, ratio, isOwn } = holdingSnapshot(profile, isCompanyFund)
  const [poster, setPoster] = useState(false)
  const [full, setFull] = useState(false)
  const trades = profile.footprints ?? []
  const positions = rows.filter(r=>(amount(r.amount) ?? 0)>0)
  const items = positions.slice(0,4).map((r,i)=>({name:r.fundName || r.fundCode || '未披露基金',value:Number(r.amount),color:chartColors[i]}))
  if(positions.length>4) items.push({name:'其他持仓',value:positions.slice(4).reduce((s,r)=>s+Number(r.amount),0),color:chartColors[4]})
  return <>
    <section id="creator-holdings" className="cp-grid cp-holdings">
      <article className="cp-card"><PanelTitle title={onlyCompany ? '本公司基金持仓' : '基金持仓'}
        end={<><small>已披露市值 <b>{money(total)}</b></small><button title="刷新实盘数据" aria-label="刷新实盘数据" onClick={refresh} disabled={refreshing}><RefreshCw size={15} className={refreshing?'animate-spin':''}/></button></>}/>
        <section className="cp-scroll" role="region" aria-label="基金持仓明细" tabIndex={0}><table className="cp-table cp-positions"><thead><tr>{['产品名称 / 代码','归属机构','持仓市值','持有收益','最近操作'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{(full?rows:rows.slice(0,4)).map((h,i)=>{
          const op=h.fundCode ? trades.filter(t=>t.fundCode===h.fundCode||t.targetFundCode===h.fundCode) : []
          const last=op.toSorted((a,b)=>(b.date??'').localeCompare(a.date??''))[0]
          const value=amount(h.amount), profit=amount(h.holdProfit)
          const gain=amount(h.holdRate) ?? (value!=null && profit!=null && value-profit>0 ? profit/(value-profit)*100 : null)
          return <tr key={h.fundCode || i}><td><section className="cp-fund" data-index={Math.min(i,4)}><p>{h.fundCode ? <DetailLink to="/fund/$code" params={{code:h.fundCode}}>{h.fundName || h.fundCode}</DetailLink> : h.fundName || EMPTY}<small>{h.fundCode || '份额待核对'}</small></p></section></td>
            <td data-label="归属机构">{h.company || (isOwn(h) ? '本公司' : EMPTY)}</td>
            <td data-label="持仓市值">{money(value)}<small>占比 {value!=null && total!=null && total>0 ? num(value/total*100,1)+'%':EMPTY}</small></td>
            <td data-label="持有收益"><b className={tone(gain)}>{pct(gain)}</b><small>{profit==null ? EMPTY : signed(profit)+' 元'}</small></td>
            <td data-label="最近操作">{last && h.fundCode ? <Link className="cp-operation-link" to="/creators/$creatorId" params={{creatorId:profile.id}} hash="creator-activity" search={{kind:'ops',share:h.fundCode,span:30}} title="查看该基金的加减仓分析">
              <b>{CREATOR_OPERATION_LABELS[last.type as keyof typeof CREATOR_OPERATION_LABELS] || '基金操作'} ›</b><small>近30天 {op.length} 笔 · <time>{last.date}</time></small></Link> : '未观察到操作'}</td>
            </tr>
        })}</tbody></table>{!rows.length && <DataPlaceholder title={onlyCompany?'当前快照未观察到本公司基金':'暂无已披露持仓'}/>}</section>
        {rows.length>4 && <button className="cp-more" onClick={()=>setFull(!full)}>{full?'收起明细':'查看全部 '+rows.length+' 只基金'}</button>}
        {rows.length > 0 && <aside className="cp-insight">
          {!onlyCompany && ratio !== EMPTY && <p>本公司基金占已披露市值 <b>{ratio}</b> · 快照含 {rows.length} 只基金</p>}
          <button disabled={!account?.export} onClick={()=>setPoster(true)}>生成定制化跟投海报</button>
        </aside>}
        {!onlyCompany && <CreatorAssetGroups id={profile.id} />}
      </article>
      <article className="cp-card cp-allocation"><PanelTitle title="持仓分布" end={<small>{profile.holdingDate ?? EMPTY}</small>}/>
        <section className="cp-allocation-split">
          {items.length > 0 && <figure className="cp-ring"><AnalyticalChart label="已披露持仓金额分布" height={156} data={{ kind: 'pie', items, legend: 'external' }} />
            {!onlyCompany && ratio !== EMPTY && <figcaption><b>{ratio}</b><small>本公司占比</small></figcaption>}</figure>}
          {items.length > 0 ? (
            <table className="cp-summary-table" aria-label="持仓配置结构摘要">
              <tbody>
                {items.map((s, i) => (
                  <tr key={i}>
                    <td className="max-w-36 truncate" title={s.name}>
                      <span className="cp-summary-dot" data-index={i} aria-hidden="true" />
                      <span className="font-medium text-foreground">{s.name}</span>
                    </td>
                    <td className="figure whitespace-nowrap text-right text-foreground/72">{money(s.value)}</td>
                    <td className="figure whitespace-nowrap text-right font-semibold text-foreground">
                      {total != null && total > 0 ? `${num((s.value / total) * 100, 1)}%` : EMPTY}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <DataPlaceholder size="compact" title="暂无持仓分布数据" />
          )}
        </section>
        <HoldingHistory profile={profile} includesFund={code => !onlyCompany || isCompanyFund(code)}/>
      </article>
    </section>
    {poster && <HoldingPoster profile={profile} rows={rows} total={total} onClose={()=>setPoster(false)}/>}
  </>
}
