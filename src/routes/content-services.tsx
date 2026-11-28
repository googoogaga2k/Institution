import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BriefcaseBusiness, Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageContent } from '@/components/layout/app-shell'
import { dataTableLink, PageHeading } from '@/components/layout/data-page'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Skeleton } from '@/components/page-skeleton'
import { commissionSummary, serviceCatalogQuery, type ServiceContext, type ServiceProduct } from '@/lib/requirement-api'
import { session } from '@/lib/session'

export const servicePrice = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
export const serviceKind = (product: ServiceProduct) => product.productKind === 'package' ? '套餐' : '定制'

function CopyCitationButton({ text }: { text: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current != null) window.clearTimeout(timerRef.current)
  }, [])

  async function handleCopy() {
    if (timerRef.current != null) window.clearTimeout(timerRef.current)
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
    timerRef.current = window.setTimeout(() => setStatus('idle'), 2000)
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        data-copied={status === 'copied' ? '' : undefined}
        data-failed={status === 'failed' ? '' : undefined}
        onClick={() => void handleCopy()}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-accent hover:text-accent-foreground active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {status === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        复制依据给商务
      </button>
      <span
        role="status"
        className={`text-xs transition-opacity duration-150 ${
          status === 'idle'
            ? 'opacity-0'
            : status === 'failed'
              ? 'opacity-100 text-destructive'
              : 'opacity-100 text-primary'
        }`}
      >
        {status === 'copied' ? '已复制' : status === 'failed' ? '复制失败，请手动选择复制' : ''}
      </span>
    </span>
  )
}

function ProductCard({ product, context, detail = false }: { product: ServiceProduct; context?: ServiceContext; detail?: boolean }) {
  const { fundOrder, creatorBrief } = useRouterState({ select: state => state.location.state })
  const isPackage = product.productKind === 'package'
  return (
    <article className="@container grid row-span-4 grid-rows-[auto_1fr_auto_auto] subgrid-rows-card">
      <Card className="grid h-full grid-rows-[auto_1fr_auto_auto] gap-4 rounded-lg border border-border bg-card p-5 transition-colors hover:border-foreground/20">
        <header className="space-y-1.5">
          <span
            className={`inline-flex w-fit items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
              isPackage
                ? 'border-primary/25 bg-primary/8 text-primary'
                : 'border-border bg-muted text-foreground/72'
            }`}
          >
            {serviceKind(product)}
          </span>
          <h2 className="text-base font-bold tracking-tight text-foreground">{product.name}</h2>
        </header>
        <p className="whitespace-pre-wrap text-sm leading-6 text-pretty text-foreground/72">{product.deliverable}</p>
        <dl className="space-y-1.5 border-t border-border pt-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-xs text-ink-tertiary">交付与计价</dt>
            <dd className="tabular text-foreground">
              {product.targetQty} 项交付物 · <strong className="text-base font-bold text-foreground">{servicePrice.format(Number(product.unitPrice))}</strong>{' '}
              <span className="text-xs text-ink-tertiary">{product.billingUnit ? `/ ${product.billingUnit}` : '（计价单位待商务核对）'}</span>
            </dd>
          </div>
          {product.deliveryMode && (
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-xs text-ink-tertiary">交付方式</dt>
              <dd className="text-foreground">{product.deliveryMode === 'publish' ? '定稿及发布' : '定稿交付'}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-2">
            <dt className="text-xs text-ink-tertiary">约定交期</dt>
            <dd className="tabular text-foreground/72">{product.leadDays ? `${product.leadDays} 个自然日` : '按本次委托约定'}</dd>
          </div>
          {detail && (
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-xs text-ink-tertiary">截止日期</dt>
              <dd className="tabular text-xs text-ink-tertiary">{product.endsOn}</dd>
            </div>
          )}
        </dl>
        <footer className="pt-1">
          <Link
            to="/content-services/$serviceId/checkout"
            params={{ serviceId: product.id }}
            search={context ?? {}}
            state={{ fundOrder, creatorBrief }}
            className="inline-flex min-h-9 w-fit items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 motion-safe:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            选择服务<span className="sr-only">：{product.name}</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </footer>
      </Card>
    </article>
  )
}

function EmptyServiceCatalog({ contact, citation }: { contact?: string | null; citation?: string }) {
  const navigate = useNavigate()
  return (
    <div className="grid flex-1 place-items-center py-6">
      <section className="w-full max-w-2xl space-y-5 rounded-lg border border-border/80 bg-card p-6 sm:p-8">
        <EmptyState
          headingLevel={2}
          title="暂无可自助发起委托的服务"
          description={contact || '请通过原对接渠道联系商务安排服务。'}
          icon={<BriefcaseBusiness aria-hidden="true" />}
          actions={
            <Button
              label="查看我的委托"
              variant="primary"
              size="sm"
              onClick={() => void navigate({ to: '/account', search: { view: 'orders' } })}
            />
          }
        />

        {citation && (
          <section className="space-y-2.5 rounded-md border border-border/80 bg-muted/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">本次带入的参考依据</h3>
              <CopyCitationButton text={citation} />
            </div>
            <p className="whitespace-pre-wrap text-xs leading-5 text-pretty text-muted-foreground">{citation}</p>
          </section>
        )}
      </section>
    </div>
  )
}

export function ServiceCatalog({ context }: { context?: ServiceContext }) {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const actor = account?.id
  const { fundOrder, creatorBrief } = useRouterState({ select: state => state.location.state })
  const citation = commissionSummary(context, fundOrder, creatorBrief)
  const catalog = useQuery(serviceCatalogQuery(actor))
  if (catalog.isPending) return <Skeleton className="h-44 rounded-2xl" />
  if (catalog.isError) return <PanelFeedback title="约定服务加载失败" onRetry={() => void catalog.refetch()} />
  return catalog.data.length
    ? (
      <section
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-4"
        aria-label="可发起委托的服务"
      >
        {catalog.data.map(product => <ProductCard key={product.id} product={product} context={context} />)}
      </section>
    )
    : <EmptyServiceCatalog contact={account?.serviceContact} citation={citation} />
}

export function ContentServices() {
  const actor = useSyncExternalStore(session.subscribe, session.get)?.account?.id
  const catalog = useQuery(serviceCatalogQuery(actor))
  const hasProducts = (catalog.data?.length ?? 0) > 0

  return (
    <PageContent nav="/content-services">
      <section className="flex flex-1 flex-col gap-4 py-3">
        <PageHeading
          title="内容服务"
          meta={hasProducts ? `共 ${catalog.data?.length ?? 0} 项可发起委托` : undefined}
          actions={
            hasProducts ? (
              <Link to="/account" search={{ view: 'orders' }} className={dataTableLink + ' text-sm font-medium'}>
                我的委托
              </Link>
            ) : undefined
          }
        />
        <ServiceCatalog />
      </section>
    </PageContent>
  )
}

export function ServiceDetail() {
  const { serviceId } = useParams({ from: '/_authenticated/content-services/$serviceId' })
  const actor = useSyncExternalStore(session.subscribe, session.get)?.account?.id
  const catalog = useQuery(serviceCatalogQuery(actor))
  const product = catalog.data?.find(item => item.id === serviceId)
  return (
    <PageContent nav="/content-services">
      <section className="max-w-2xl space-y-4 py-5">
        <Link to="/content-services" className={dataTableLink}>返回内容服务</Link>
        {catalog.isPending ? <Skeleton className="h-48 rounded-2xl" />
          : catalog.isError ? <PanelFeedback title="约定服务加载失败" onRetry={() => void catalog.refetch()} />
          : product ? <ProductCard product={product} detail /> : <DataPlaceholder title="该约定服务当前不可用" />}
      </section>
    </PageContent>
  )
}
