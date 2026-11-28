import { useState, useSyncExternalStore } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TextArea } from '@/components/ui/input'
import { currentReportMonth } from '@/components/monthly-fulfilment'
import { DeliveryPreview, safeLink } from '@/components/delivery-preview'
import { AccountLayout } from '@/components/layout/account-layout'
import { PageContent } from '@/components/layout/app-shell'
import { DataTablePanel, dataTableLink } from '@/components/layout/data-page'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Freshness } from '@/components/freshness'
import { PickTray } from '@/components/pick-tray'
import { Skeleton } from '@/components/page-skeleton'
import { AppearancePicker } from '@/components/workspace-preferences'
import { requirementApi, requirementDetailQuery, type Delivery } from '@/lib/requirement-api'
import { isAlipayPostLink } from '@/lib/sentiment-api'
import { session, signOut } from '@/lib/session'
import { ServiceCatalog } from './content-services'
import { Orders, Resources, phase, money } from './order-workbench'

declare module '@tanstack/react-router' {
  interface HistoryState {
    creatorBrief?: string
    fundOrder?: import('@/lib/requirement-api').FundOrder
  }
}

export function Requirements() {
  const navigate = useNavigate({ from: '/account' })
  const search = useSearch({ from: '/_authenticated/account' })
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const view = search.create || search.id ? 'orders' : search.view || 'orders'
  return <PageContent title="个人中心">
    <AccountLayout active={view}>
      {(search.create || search.id) && <Link to="/account" search={{ view: 'orders' }}
        className={dataTableLink + ' inline-flex w-fit items-center gap-1.5 print:hidden'}>
        <ArrowLeft size={15}/> 返回委托列表
      </Link>}
      {search.create ? <ServiceCatalog context={{ fund: search.fund, news: search.news, evidence: search.evidence, subject: search.subject, marketCitation: search.marketCitation }}/>
        : search.id ? <Detail key={search.id} id={search.id} actor={account?.id} version={search.version}/>
        : view === 'suppliers' ? <Resources actor={account?.id}/>
        : view === 'profile' ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-card p-5">
                <h2 className="panel-title-art">机构账户信息</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border bg-muted px-4 py-3">
                    <span className="text-xs text-ink-tertiary">当前登录账号</span>
                    <strong className="mt-1 block text-base font-semibold text-foreground">{account?.name || '—'}</strong>
                  </div>
                  <div className="rounded-md border border-border bg-muted px-4 py-3">
                    <span className="text-xs text-ink-tertiary">所属机构</span>
                    <strong className="mt-1 block text-base font-semibold text-foreground">{account?.customerName || '—'}</strong>
                  </div>
                </div>
              </div>
              <DataTablePanel title="工作台偏好与工具">
                <div className="divide-y divide-border/70 px-5 text-sm">
                  <div className="flex items-center justify-between py-3.5"><span className="text-muted-foreground">界面外观</span><AppearancePicker /></div>
                  <div className="flex items-center justify-between py-3.5"><span className="text-muted-foreground">数据更新基准</span><Freshness /></div>
                  <div className="flex items-center justify-between py-3.5"><span className="text-muted-foreground">已选对比条目</span><PickTray /></div>
                  <div className="flex justify-end py-4">
                    <Button variant="secondary" label="退出登录" onClick={async()=>{await signOut();await navigate({to:'/sign-in'})}} />
                  </div>
                </div>
              </DataTablePanel>
            </div>
          ) : <Orders key={[account?.id,search.attention,search.reportMonth].join(':')} actor={account?.id} initialGroup={search.attention} reportMonth={search.reportMonth}/>}
    </AccountLayout>
  </PageContent>
}

function Detail({ id, actor, version }: { id: string; actor?: string; version?: string }) {
  const query = useQuery(requirementDetailQuery(id, actor))
  if (query.isPending) return <Skeleton className="h-52"/>
  if (query.isError) return <PanelFeedback title="委托详情加载失败" onRetry={() => void query.refetch()}/>
  const { request, status, deliverables, evidence, products, contract } = query.data
  const evidenceLink = isAlipayPostLink(evidence?.url) ? evidence.url : safeLink(evidence?.url ?? null)
  const visible = deliverables
    .toSorted((a,b) => Number(b.versionId === version) - Number(a.versionId === version)
      || Number(b.needsConfirmation) - Number(a.needsConfirmation)
      || Number(b.status === 'revising') - Number(a.status === 'revising'))
  return <section aria-label="委托详情" className="grid items-start gap-4 pb-5 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
    <DataTablePanel title="稿件与交付进度">
      {version && !visible.some(item => item.versionId === version) && <p role="status" className="p-4 text-sm">原版本已更新，下面是当前交付稿。</p>}
      {visible.length ? visible.map(item => <DeliveryRow key={[item.slotId, item.contentId, item.versionId].join(':')}
        id={id} delivery={item} closed={status === 'closed'} canConfirm={query.data.canConfirm}/>) : <DataPlaceholder title="暂无交付记录"/>}
    </DataTablePanel>
    <DataTablePanel title="委托信息">
      <div className="flex flex-col gap-3 p-4 text-sm">
        <h2 className="text-base font-semibold">{request.title}</h2>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-primary">{phase[status] || status}</p>
          <Link
            to="/account"
            search={{
              view: 'orders',
              reportMonth: request.deadline && /^\d{4}-(0[1-9]|1[0-2])/.test(request.deadline)
                ? request.deadline.slice(0, 7)
                : currentReportMonth(),
            }}
            className="text-xs font-medium text-primary hover:underline"
          >
            查看当期月度交付报告 →
          </Link>
        </div>
        <dl className="space-y-2 text-sm">
          <OrderField label="委托编号" value={request.requirement_no}/>
          <OrderField label="服务对象" value={products.map(product => product.productName + ' · ' + product.code).join('、') || '公司级服务'}/>
          <OrderField label="传播方向" value={request.order_brief?.direction}/>
          <OrderField label="目标受众" value={request.order_brief?.audience}/>
          <OrderField label="约定发布渠道" value={Object.values(request.order_brief?.publicationChannels ?? {}).join('、')}/>
          <OrderField label="尚待发布" value={query.data.missingChannels?.join('、')}/>
          <OrderField label="目标渠道" value={request.order_brief?.platforms?.join('、')}/>
          <OrderField label="期望交付物" value={request.order_brief?.requestedDeliverable}/>
          <OrderField label="交付规格" value={request.order_brief?.deliverable}/>
          <OrderField label="约定稿件" value={request.target_qty != null ? request.target_qty + ' 篇' : '未登记'}/>
          {contract.unit && <OrderField label={contract.unit === '发布次' ? '约定发布' : '合同数量'} value={(contract.agreed ?? '未登记') + ' ' + (contract.unit === '发布次' ? '次' : contract.unit)}/>}
          {contract.remaining != null && <OrderField label={contract.unit === '发布次' ? '待发布' : '合同待交'} value={contract.remaining + ' ' + (contract.unit === '发布次' ? '次' : contract.unit)}/>}
          <OrderField label="期望交付日期" value={request.deadline}/>
          {request.budget != null && <OrderField label="约定金额" value={money(request.budget)}/>}
          <OrderField label="补充要求" value={request.description}/>
        </dl>
        {evidence && <p>引用来源 {[evidence.source, evidence.fundCode, evidence.date && '发布 '+evidence.date.slice(0,10), evidence.observedAt && '采集 '+evidence.observedAt.slice(0,10)].filter(Boolean).join(' · ')} {evidenceLink
          ? <a href={evidenceLink} target="_blank" rel="noreferrer" className={dataTableLink}>{evidence.title || evidence.source || '查看来源'}</a>
          : evidence.title}</p>}
        {!!query.data.publications?.length && <section aria-label="实际发布记录">
          <h3 className="font-semibold">实际发布 · {query.data.publications.length} 次</h3>
          <ul className="divide-y divide-border">{query.data.publications.map(post => {
            const url = safeLink(post.url)
            return <li key={post.id} id={'post-'+post.id} className="scroll-mt-16 py-2">
              <p>{[post.platform, post.account, post.publishedAt?.slice(0,10)].filter(Boolean).join(' · ') || '已发布'}</p>
              {url && <a href={url} target="_blank" rel="noreferrer" className={dataTableLink}>查看发布原帖</a>}
              {post.proofs.length > 0 && <DeliveryPreview delivery={{title:'发布凭证',body:null,files:post.proofs}}/>}
            </li>
          })}</ul>
        </section>}
      </div>
    </DataTablePanel>
  </section>
}

function OrderField({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return <section className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
    <dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd>
  </section>
}

function DeliveryRow({ id, delivery, closed, canConfirm }: { id: string; delivery: Delivery; closed: boolean; canConfirm: boolean }) {
  const cache = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const confirm = useMutation({
    mutationFn: () => requirementApi.confirm(id, delivery.contentId!, delivery.versionId!),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['requirements'] }),
  })
  const feedback = useMutation({
    mutationFn: () => requirementApi.feedback(id, delivery.contentId!, delivery.versionId!, reason.trim()),
    onSuccess: async () => {
      setEditing(false)
      setReason('')
      await cache.invalidateQueries({ queryKey: ['requirements'] })
    },
  })
  return <article className="flex flex-col gap-3 border-b border-border p-4 last:border-b-0">
    <div className="flex flex-wrap gap-2">
      <h3 className="font-semibold">{delivery.title || delivery.name || '交付物'}</h3>
      {delivery.versionNo != null && <small className="text-muted-foreground">v{delivery.versionNo}</small>}
      {!closed && delivery.status === 'revising' && <small className="text-primary">等运营改稿</small>}
      {!closed && delivery.status === 'making' && <small className="text-muted-foreground">运营制作中</small>}
      {delivery.status === 'delivered' && !delivery.needsConfirmation && !delivery.confirmed && <small className="text-primary">已交定稿</small>}
      {delivery.confirmed && <small className="text-primary">客户已确认</small>}
      {delivery.needsConfirmation && <small className="text-primary">待客户确认</small>}
    </div>
    {delivery.versionId && <DeliveryPreview delivery={delivery}/>}
    {delivery.feedback && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{delivery.feedback}</p>}
    {delivery.needsConfirmation && canConfirm && !editing && <div className="flex flex-wrap gap-2">
      {confirming ? <>
        <p className="text-sm">确认后将记录本版定稿意见。</p>
        <Button label="确认定稿" isDisabled={confirm.isPending} onClick={() => confirm.mutate()}/>
        <Button label="取消" variant="secondary" isDisabled={confirm.isPending} onClick={() => setConfirming(false)}/>
      </> : <Button label="确认本版" onClick={() => setConfirming(true)}/>}
    </div>}
    {confirm.isError && <p role="alert" className="text-sm text-destructive">{confirm.error.message}</p>}
    {delivery.canFeedback && canConfirm && !confirming && (editing ? <>
      <TextArea label="问题位置与修改意见" value={reason} onChange={setReason} isRequired maxLength={500} width="100%"/>
      <div className="flex flex-wrap gap-2">
        <Button label="提交反馈" isDisabled={!reason.trim() || feedback.isPending} onClick={() => feedback.mutate()}/>
        <Button label="取消" variant="secondary" isDisabled={feedback.isPending} onClick={() => setEditing(false)}/>
      </div>
    </> : <Button label="反馈问题" variant="secondary" onClick={() => setEditing(true)}/>)}
    {feedback.isError && <p role="alert" className="text-sm text-destructive">{feedback.error.message}</p>}
  </article>
}
