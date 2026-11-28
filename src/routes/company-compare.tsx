import { useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useQueries, useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { PageContent } from '@/components/layout/app-shell'
import { CompareHeader, OperatingMatrix, fieldClass, panelClass, workspaceClass } from '@/components/compare-workspace'
import { FundCompanyIdentity } from '@/components/fund-company-identity'
import { PlatformIcon, platformLabel } from '@/components/platform-icon'
import { plazaFilterPill } from '@/components/plaza-platform-filter'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { channelQueries, listedFunds } from '@/lib/channel-api'
import { COMPARE_MAX } from '@/lib/compare'
import { contentApi, contentKeys } from '@/lib/content-api'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { num } from '@/lib/format'
import { boardPlatformName } from './fund-leaderboards'
import { isAntPlatform } from './fund-platform-trend'

const own = {self:true,sort:'antHolders:desc',pageNum:1}
type Detail = 'coverage' | 'board' | 'content' | 'impressions' | 'pageViews'
const labels: Record<Detail,string> = {coverage:'平台观察到的份额',board:'上榜份额',content:'关联内容',impressions:'曝光量',pageViews:'产品页浏览量'}

export function CompanyCompare() {
  const search = useSearch({from:'/_authenticated/company-compare'})
  const navigate = useNavigate({from:'/company-compare'})
  const update = (patch: Partial<typeof search>) => void navigate({search:old=>({...old,...patch}),replace:true,resetScroll:false})
  const catalog = useQuery({queryKey:peerKeys.plaza(own),queryFn:({signal})=>peerApi.plaza(own,signal),staleTime:60000})
  const ownName = catalog.data?.rows.find(row=>row.isUs)?.company
  const owners = [...new Set(search.ids ? search.ids.split(',').filter(Boolean) : ownName ? [ownName] : [])].slice(0,COMPARE_MAX)
  const [draft,setDraft] = useState('')
  const [boardId,setBoard] = useState('')
  const [target,setTarget] = useState<{owner:string;kind:Detail;page:number}>()
  const [reportDay,setReportDay] = useState('')
  const platforms = catalog.data?.platforms ?? []
  const platform = platforms.find(p=>p.id===search.platform) ?? platforms.find(isAntPlatform) ?? platforms[0]
  const ant = !!platform && isAntPlatform(platform)
  const [removedDefault,setRemovedDefault] = useState(false)
  const selected = !search.ids && removedDefault ? [] : owners
  const focus = selected.includes(target?.owner ?? '') ? target!.owner : selected[0]
  const kind = target?.owner === focus ? target?.kind ?? 'coverage' : 'coverage'
  const page = target?.owner === focus ? target?.page ?? 1 : 1
  const open = (owner:string,kind:Detail) => setTarget({owner,kind,page:1})
  const choose = (ids:string[]) => {setRemovedDefault(!ids.length);update({ids:ids.join(',') || undefined})}
  const observations = useQueries({queries:selected.map(owner => {
    const args={company:owner,platform:platform?.id,pageNum:1}
    return {queryKey:peerKeys.plaza(args),queryFn:({signal}:{signal:AbortSignal})=>peerApi.plaza(args,signal),enabled:!!platform,staleTime:60000}
  })})
  const reports = useQueries({queries:selected.map(owner=>({queryKey:['peers','company-disclosures',owner,platform?.id],
    queryFn:({signal}:{signal:AbortSignal})=>peerApi.companyDisclosures(owner,platform!.id,signal),enabled:!!platform,staleTime:60000}))})
  const content = useQueries({queries:selected.map(owner=>{
    const args={kind:'company',owner}
    return {queryKey:contentKeys.exposures(args),queryFn:({signal}:{signal:AbortSignal})=>contentApi.exposures(args,signal),enabled:ant}
  })})
  const boards = useQuery(channelQueries.boards())
  const platformRows = (boards.data?.rows ?? []).filter(r=>r.fundCode && r.boardCode && r.rankNo>0 && boardPlatformName(r.channel ?? '')===platformLabel(platform?.name ?? ''))
  const boardNames = new Map(platformRows.map(r=>[r.boardCode!,r.boardName || r.boardCode!]))
  const board = boardNames.has(boardId) ? boardId : [...boardNames].find(([,name])=>name.includes('热销'))?.[0] ?? [...boardNames.keys()][0]
  const currentBoard = platformRows.filter(r=>r.boardCode===board)
  const dates = [...new Set(reports.flatMap(q=>q.data?.rows.filter(r=>r.impressions!=null || r.pageViews!=null).map(r=>r.date) ?? []))].sort().reverse()
  const date = dates.includes(reportDay) ? reportDay : dates[0]
  const daily = selected.map((_,i)=>reports[i].data?.rows.filter(r=>r.date===date) ?? [])
  const button = (owner:string,key:Detail,value:string) => <button type="button" className="font-semibold text-primary hover:underline" onClick={()=>open(owner,key)}>{value}</button>
  const missing = (q:{isError:boolean;isPending:boolean})=>q.isError?'读取失败':q.isPending?'读取中':'未披露'
  const rows = [
    {label:labels.coverage,cells:selected.map((owner,i)=>observations[i].data ? button(owner,'coverage',num(observations[i].data!.total,0)+' 个') : missing(observations[i]))},
    {label:labels.board,cells:selected.map(owner=>board ? button(owner,'board',listedFunds(currentBoard.filter(r=>r.owner===owner)).size+' 个') : missing(boards))},
    ...(['impressions','pageViews'] as const).filter(key=>daily.some(group=>group.some(r=>r[key]!=null))).map(key=>({label:labels[key],cells:selected.map((owner,i)=>{
      const visible=daily[i].filter(r=>r[key]!=null)
      return visible.length ? <>{button(owner,key,num(visible.reduce((s,r)=>s+Number(r[key]),0),0)+' 次')}<small className="block text-muted-foreground">{visible.length} 个披露份额 · {date}</small></> : missing(reports[i])
    })})),
    ...(ant ? (['posts','reads'] as const).map(key=>({label:key==='posts'?'近 30 日关联帖子':'关联帖子阅读量',cells:selected.map((owner,i)=>{
      const value=content[i].data?.companies.find(c=>c.owner===owner)?.[key]
      return value==null ? missing(content[i]) : button(owner,'content',num(value,0)+(key==='posts'?' 篇':' 次'))
    })})) : []),
  ]
  const args={company:focus,platform:platform?.id,pageNum:page,sort:kind==='content'?'antPosts:desc':undefined}
  const detail=useQuery({queryKey:peerKeys.plaza(args),queryFn:({signal})=>peerApi.plaza(args,signal),enabled:!!focus && !!platform && (kind==='coverage'||kind==='content'),staleTime:60000})
  const boardFunds=currentBoard.filter(r=>r.owner===focus).sort((a,b)=>a.rankNo-b.rankNo)
  const dailyFunds=(daily[selected.indexOf(focus)] ?? []).filter(r=>(kind==='impressions'||kind==='pageViews') && r[kind]!=null)
  const available = (catalog.data?.companies ?? []).filter(name=>!selected.includes(name) && name.includes(draft.trim()))
  const add = (name:string) => {if(selected.length<COMPARE_MAX && available.includes(name)){choose([...selected,name]);setDraft('')}}
  const failed = [...observations,...reports,...content,boards].filter(q=>q.isError)
  return <PageContent nav="/peers" title="公司对比"><section className={workspaceClass}>
    <p className="text-xs text-muted-foreground">{platform?.name || '请选择平台'} · {date ? '披露日 '+date : '暂无披露日'} · 榜单快照 {boards.data?.statDate || '未取得'}</p>
    <CompareHeader kind="company"/>
    <section className={panelClass}><header className="flex flex-wrap items-center gap-2"><h2 className="panel-title-art mr-auto">对比公司</h2>
      <input aria-label="搜索基金公司" placeholder="搜公司名称" className={fieldClass} value={draft} onChange={e=>setDraft(e.target.value)}/>
      <select aria-label="添加公司" className={fieldClass} disabled={selected.length>=COMPARE_MAX} value="" onChange={e=>add(e.target.value)}>
        <option value="">{available.length?'添加公司':'无匹配公司'}</option>{available.map(name=><option key={name}>{name}</option>)}</select></header>
      <section className="flex flex-wrap gap-2">{selected.map(owner=><span className="inline-flex items-center gap-2 rounded-xl border border-border bg-accent/45 px-3 py-2 text-sm" key={owner}>
        <Link to="/company/$owner" params={{owner}} className="inline-flex items-center gap-2 hover:text-primary"><FundCompanyIdentity name={owner}/></Link>
        <button aria-label={'移除'+owner} onClick={()=>choose(selected.filter(x=>x!==owner))}><X size={14}/></button></span>)}</section>
      <fieldset className="flex flex-wrap gap-1.5" aria-label="公司对比平台">{platforms.map(p=><button key={p.id} className={plazaFilterPill} aria-pressed={p.id===platform?.id}
        onClick={()=>{update({platform:p.id});setTarget(undefined);setBoard('')}}><PlatformIcon name={p.name}/>{p.name}</button>)}</fieldset>
    </section>
    {catalog.isError && <PanelFeedback title="平台及公司名录读取失败" onRetry={()=>void catalog.refetch()}/>}
    {!selected.length ? catalog.isPending ? <Skeleton className="h-48"/> : <DataPlaceholder title="添加基金公司开始对比"/> : <>
    <section className={panelClass}><header className="flex flex-wrap items-center gap-3"><h2 className="panel-title-art mr-auto">平台经营对照</h2>
      {dates.length>0 && <label className="text-xs">经营日报 <select className={fieldClass} value={date} onChange={e=>setReportDay(e.target.value)}>{dates.map(day=><option key={day}>{day}</option>)}</select></label>}
      {board && <label className="text-xs">榜单 <select className={fieldClass} value={board} onChange={e=>setBoard(e.target.value)}>{[...boardNames].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
      {board && <small className="text-muted-foreground">{boards.data?.statDate}</small>}</header>
      <OperatingMatrix label="公司平台经营指标" columns={selected.map(owner=>({key:owner,title:owner}))} rows={rows}/>
      {failed.length>0 && <PanelFeedback title="部分经营数据读取失败" onRetry={()=>failed.forEach(q=>void q.refetch())}/>}
    </section>
    <section className={panelClass}><header className="flex flex-wrap items-center gap-3"><h2 className="panel-title-art">产品明细</h2><small>{focus} · {labels[kind]}</small></header>
      {kind==='board' ? boardFunds.length ? <ol className="divide-y divide-border">{boardFunds.map(r=><li key={r.fundCode} className="flex items-center gap-4 py-2 text-sm">
        <b className="figure text-primary">第 {r.rankNo} 名</b><Link to="/fund/$code" params={{code:r.fundCode!}}>{r.fundName || r.fundCode}</Link>
        <Link to="/channels" search={{channel:r.channel ?? undefined,board,date:boards.data?.statDate ?? undefined,fund:r.fundCode!}} className="ml-auto text-primary">{r.prevRank ? '上期第 '+r.prevRank+' 名':'查看榜位记录'}</Link></li>)}</ol> : <DataPlaceholder title="本期该公司没有可见上榜份额"/>
      : kind==='impressions'||kind==='pageViews' ? !dailyFunds.length ? <DataPlaceholder title="该公司在所选日报日没有此项披露"/> : <ul className="divide-y divide-border">{dailyFunds.map(r=><li key={r.code} className="flex justify-between py-2 text-sm"><Link to="/fund/$code" params={{code:r.code}}>{r.code} ↗</Link><span className="figure">{num(r[kind],0)} 次</span></li>)}</ul>
      : detail.isError ? <PanelFeedback title="产品明细读取失败" onRetry={()=>void detail.refetch()}/> : !detail.data ? <Skeleton className="h-40"/> :
        !detail.data.rows.length ? <DataPlaceholder title="当前平台暂无可见产品"/> : <>
        <ul className="divide-y divide-border">{detail.data.rows.map(f=><li key={f.code} className="flex flex-wrap items-center gap-3 py-2 text-sm">
          <Link to="/fund/$code" params={{code:f.code}} hash={kind==='content'?'fund-sentiment':'channel-metrics'} className="font-medium hover:text-primary">{f.name || f.code}</Link>
          <small className="figure text-muted-foreground">{f.code}</small><span className="ml-auto text-xs">{kind==='content' ? (f.antPosts==null?'未披露':f.antPosts+' 篇') : f.category}</span></li>)}</ul>
        {detail.data.total>detail.data.pageSize && <nav aria-label="产品明细分页" className="flex justify-end gap-4 text-xs"><button disabled={page<=1} onClick={()=>setTarget({owner:focus,kind,page:page-1})}>上一页</button>
          <span className="figure">{page} / {Math.ceil(detail.data.total/detail.data.pageSize)}</span><button disabled={page*detail.data.pageSize>=detail.data.total} onClick={()=>setTarget({owner:focus,kind,page:page+1})}>下一页</button></nav>}
      </>}
    </section></>}
  </section></PageContent>
}
