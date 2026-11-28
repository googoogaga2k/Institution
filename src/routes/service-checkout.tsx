import { useState, useSyncExternalStore, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useRouterState, useSearch } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ISODateString } from '@/components/ui/calendar'
import { Button } from '@/components/ui/button'
import { DateInput } from '@/components/ui/calendar'
import { NumberInput, TextArea } from '@/components/ui/input'
import { Selector } from '@/components/ui/select'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { PageContent } from '@/components/layout/app-shell'
import { dataTableLink } from '@/components/layout/data-page'
import { Skeleton } from '@/components/page-skeleton'
import { commissionSummary, productOptionQuery, requirementApi, serviceCatalogQuery, type ProductOption } from '@/lib/requirement-api'
import { session } from '@/lib/session'
import { serviceKind, servicePrice } from './content-services'

function shareLabel(item: ProductOption) {
  return (item.shareName || item.productName) + ' · ' + item.code
}

export function ServiceCheckout() {
  const { serviceId } = useParams({ from: '/_authenticated/content-services/$serviceId/checkout' })
  const search = useSearch({ from: '/_authenticated/content-services/$serviceId/checkout' })
  const { fundOrder, creatorBrief } = useRouterState({ select: state => state.location.state })
  const navigate = useNavigate()
  const cache = useQueryClient()
  const actor = useSyncExternalStore(session.subscribe, session.get)?.account?.id
  const catalog = useQuery(serviceCatalogQuery(actor))
  const products = useQuery(productOptionQuery(actor))
  const [quantity, setQuantity] = useState<number | null>(1)
  const [share, setShare] = useState<string>()
  const [deadline, setDeadline] = useState<ISODateString>()
  const [invalidDate, setInvalidDate] = useState(false)
  const [instructions, setInstructions] = useState('')
  const normalizeChannel = (ch: string) => (ch === 'ant_wealth' ? '蚂蚁财富社区' : ch === 'xiaohongshu' ? '小红书' : ch === 'tiantian' ? '天天基金' : ch === 'xueqiu' ? '雪球' : ch === 'wechat' ? '公众号' : ch)
  const [platforms, setPlatforms] = useState<string[]>(() => [...new Set((fundOrder?.platforms ?? []).map(normalizeChannel))])
  const availableChannels = [...new Set(['蚂蚁财富社区', '小红书', '天天基金', '雪球', '公众号', ...platforms])]
  const [brief, setBrief] = useState(creatorBrief ?? '')
  const description = [fundOrder?.description || search.subject, fundOrder?.instructions, brief.trim(), instructions.trim()].filter(Boolean).join('\n')
  const product = catalog.data?.find(item => item.id === serviceId)
  const requestedShare = products.data?.find(item => item.code === search.fund)?.id
  const productShareId = share === undefined ? requestedShare ?? (search.fund ? undefined : 'company')
    : share === 'company' || products.data?.some(item => item.id === share) ? share : undefined
  const selected = products.data?.find(item => item.id === productShareId)
  const subjectLabel = productShareId === 'company' ? '公司级服务' : selected && shareLabel(selected)
  const source = commissionSummary({ ...search, fund: undefined }, fundOrder ? { ...fundOrder, platforms } : undefined)
  const summary = [subjectLabel && '服务对象：' + subjectLabel, source && '参考资料：' + source].filter(Boolean).join('\n')
  const create = useMutation({
    mutationFn: requirementApi.create,
    onSuccess: async saved => {
      await cache.invalidateQueries({ queryKey: ['requirements'] })
      await navigate({ to: '/account', search: { id: saved.id }, replace: true })
    },
  })
  const maxQuantity = product?.maxQuantity ?? (product?.productKind === 'package' ? 50 : 200)
  const validQuantity = quantity != null && Number.isInteger(quantity) && quantity >= 1 && quantity <= maxQuantity
  const ready = !!product && validQuantity && !!deadline && !invalidDate && description.length <= 2000 && products.isSuccess && !!productShareId && !create.isPending

  function purchaseSummaryText() {
    if (!product || !validQuantity || quantity == null) return '— 项交付物'
    const unit = product.billingUnit?.trim()
    const totalDeliverables = product.targetQty * quantity
    if (product.targetQty === 1 && unit) {
      const modeSuffix = product.deliveryMode === 'publish' ? '（含发布）' : '定稿'
      return `采购 ${quantity} ${unit}${unit.endsWith('稿') ? '' : modeSuffix}`
    }
    if (unit) {
      return `采购 ${quantity} ${unit}，含 ${totalDeliverables} 项交付`
    }
    return `采购 ${quantity} 份，含 ${totalDeliverables} 项交付`
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || quantity == null || !deadline) return
    create.mutate({
      serviceAgreementId: serviceId, quantity, deadline,
      instructions: description, marketCitation: search.marketCitation,
      platforms: platforms.length ? platforms : undefined, requestedDeliverable: fundOrder?.deliverable, category: fundOrder?.category,
      productShareId: productShareId === 'company' ? undefined : productShareId,
      sourceNewsId: search.evidence ? undefined : search.news, sourceProductEvidence: search.evidence,
    })
  }

  return <PageContent nav="/content-services">
    <section className="mx-auto max-w-2xl space-y-4 py-5">
      <Link to="/content-services" className={dataTableLink}>返回内容服务</Link>
      {catalog.isPending ? <Skeleton className="h-48"/>
        : catalog.isError ? <PanelFeedback title="约定服务加载失败" onRetry={() => void catalog.refetch()}/>
        : !product ? <DataPlaceholder title="该约定服务当前不可用"/>
        : <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <header className="space-y-2">
            <p className="text-xs text-primary">{serviceKind(product)}</p>
            <h1 className="text-xl font-semibold">{product.name}</h1>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{product.deliverable}</p>
            <p className="text-sm">{[product.deliveryMode && (product.deliveryMode==='publish'?'定稿及发布':'定稿交付'), product.leadDays?'约定交期 · '+product.leadDays+' 个自然日':'交期按本次委托约定'].filter(Boolean).join(' · ')}</p>
          </header>
          <Selector label="服务对象" value={productShareId} onChange={setShare} width="100%"
            options={[{ value: 'company', label: '公司级服务' }, ...(products.data ?? []).map(item => ({
              value: item.id, label: shareLabel(item),
            }))]}/>
          {products.isSuccess && !productShareId && <p role="status">原选份额当前不可用，请重新选择服务对象。</p>}
          {products.isError && <PanelFeedback title="基金份额加载失败" onRetry={() => void products.refetch()}/>}
          <section className="grid gap-4 sm:grid-cols-2">
            <NumberInput label={product.billingUnit ? `采购数量（${product.billingUnit}，上限 ${maxQuantity}）` : `采购数量（上限 ${maxQuantity}）`} value={quantity} onChange={setQuantity} min={1} max={maxQuantity}
              isIntegerOnly isRequired width="100%"/>
            <DateInput label="期望交付日期" value={deadline} onChange={setDeadline}
              entryErrorBehavior="complete" onEntryErrorChange={error => setInvalidDate(!!error)} isRequired width="100%"/>
          </section>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">目标渠道（可按需调整）</legend>
            <div className="flex flex-wrap gap-3 text-sm">
              {availableChannels.map(ch => (
                <label key={ch} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={platforms.includes(ch)}
                    onChange={e => setPlatforms(prev => e.target.checked ? [...prev, ch] : prev.filter(p => p !== ch))}
                  />
                  <span>{ch === '蚂蚁财富社区' ? '蚂蚁财富' : ch}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {summary && <section className="space-y-1 text-sm"><h2 className="font-medium">委托摘要</h2><p className="whitespace-pre-wrap">{summary}</p></section>}
          {creatorBrief && <TextArea label="委托参考材料" value={brief} onChange={setBrief} width="100%"/>}
          {description.length > 2000 && <p role="alert">委托说明和补充要求合计最多 2000 字，请缩短要求。</p>}
          <TextArea label="补充要求" value={instructions} onChange={setInstructions} maxLength={500} width="100%"/>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm">{purchaseSummaryText()} · <strong>
              {validQuantity ? servicePrice.format(Number(product.unitPrice) * quantity) : '—'}
            </strong></p>
            <Button type="submit" variant="primary" label={create.isPending ? '正在提交…' : '提交委托'} isDisabled={!ready}/>
          </footer>
          {create.isError && <p role="alert" className="text-sm text-destructive">{create.error.message}</p>}
        </form>}
    </section>
  </PageContent>
}
