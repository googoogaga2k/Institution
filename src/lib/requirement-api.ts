import { queryOptions } from '@tanstack/react-query'
import { pcRequest } from '@/lib/api'
import { session } from '@/lib/session'

export type ServiceProduct = {
  id: string; name: string; productKind: 'package' | 'custom'; deliverable: string
  targetQty: number; unitPrice: string | number; endsOn: string
  billingUnit: string | null; deliveryMode: string | null; leadDays: number | null; maxQuantity?: number
}
export type FundOrder = { category: string; deliverable: string; platforms: string[]; description: string; instructions: string }
export function commissionSummary(context: ServiceContext | undefined, order?: FundOrder, creator?: string) {
  return [context?.subject, order?.description, order?.platforms.length && '目标渠道：' + order.platforms.join('、'),
    order?.deliverable && '期望交付物：' + order.deliverable, order?.instructions, creator,
    context?.fund && '服务份额：' + context.fund, context?.marketCitation, context?.news && '资讯编号：' + context.news,
    context?.evidence && '原帖引用：' + context.evidence].filter(Boolean).join('\n')
}
export type ServiceContext = { fund?: string; news?: string; evidence?: string; subject?: string; marketCitation?: string }

export type Supplier = { id: string; name: string; platforms: string[]; specialty: string | null; rating: string | null }
export type OrderBrief = {
  publicationChannels?: Record<string,string>; platforms?: string[]; requestedDeliverable?: string; marketCitation?: string
  businessShared?: boolean; direction?: string; audience?: string
  category?: string; deliverable?: string; units?: number; perUnitQty?: number; unitPrice?: string | number
  preferredSupplier?: string; preferredSupplierId?: string; assignedSupplier?: string; assignedSupplierId?: string
  activity?: { at: string; actor: string; action: string }[]
}
export type PendingVersion = { contentId: string; versionId: string; title: string | null; versionNo: number | null }
export type ReleasedVersion = { versionId: string; title: string | null; versionNo: number | null; visibleAt: string | null }
export type OrderRow = { request: Requirement; status: string; pending: PendingVersion[]; released: ReleasedVersion[] }
export type Requirement = {
  requirement_no: string | null; order_brief?: OrderBrief
  id: string; title: string; status: string
  description: string | null; target_qty: string | null; deadline: string | null
  budget: string | null; product_share_ids: string[]; project_id: string | null
}
export type ProductOption = { id: string; code: string; productName: string; shareName: string | null }
export type FileAsset = { id:string; name:string; path:string }
export type Delivery = {
  slotId: string; name: string | null; contentId: string | null; versionId: string | null
  versionNo: number | null; title: string | null; body: string | null
  files: FileAsset[]; status: string; feedback: string | null; canFeedback: boolean; needsConfirmation: boolean; confirmed: boolean
}
export type RequirementDetail = {
  request: Requirement; status: string; deliverables: Delivery[]; products: ProductOption[]; canConfirm: boolean
  contract: {unit: string | null; agreed: number | null; delivered: number | null; remaining: number | null}
  missingChannels: string[]
  publications: {id: string; versionId: string | null; account: string | null; platform: string | null; publishedAt: string | null; url: string | null; proofs: FileAsset[]}[]
  evidence: { id: string | null; observedAt?: string | null; title: string | null; source: string | null; url: string | null; date?: string | null; fundCode?: string | null } | null
}
type OrderForm = {
  platforms?: string[]; category?: string; requestedDeliverable?: string
  serviceAgreementId: string; quantity: number; productShareId?: string; deadline: string
  instructions: string; marketCitation?: string; sourceNewsId?: string; sourceProductEvidence?: string
}

function auth(signal?: AbortSignal) {
  return { base: '/portal/pc/requirements', token: session.get()?.token, signal }
}

export function productOptionQuery(actor: string | undefined) {
  return queryOptions({
    queryKey: ['requirements', 'products', actor],
    queryFn: ({ signal }) => requirementApi.products(signal),
    enabled: Boolean(actor),
  })
}

export const requirementApi = {
  workspace: (signal: AbortSignal) => pcRequest<OrderRow[]>('/workspace', auth(signal)),
  suppliers: (signal: AbortSignal) => pcRequest<Supplier[]>('/suppliers', auth(signal)),
  products: (signal: AbortSignal) => pcRequest<ProductOption[]>('/products', auth(signal)),
  catalog: (signal: AbortSignal) => pcRequest<ServiceProduct[]>('/catalog', auth(signal)),
  detail: (id: string, signal: AbortSignal) => pcRequest<RequirementDetail>(`/${id}`, auth(signal)),
  create: (body: OrderForm) => pcRequest<Requirement>('', { ...auth(), body }),
  confirm: (id: string, contentId: string, versionId: string) =>
    pcRequest<void>(`/${id}/deliverables/${contentId}/versions/${versionId}/confirm`, { ...auth(), method: 'POST' }),
  feedback: (id: string, contentId: string, versionId: string, reason: string) =>
    pcRequest<void>(`/${id}/deliverables/${contentId}/feedback`, { ...auth(), body: { versionId, reason } }),
}

export function requirementDetailQuery(id: string, actor?: string) {
  return queryOptions({
    queryKey: ['requirements', 'detail', id, actor],
    enabled: Boolean(actor),
    staleTime: 0,
    gcTime: 0,
    queryFn: ({ signal }) => requirementApi.detail(id, signal),
  })
}

export function serviceCatalogQuery(actor: string | undefined) {
  return queryOptions({
    queryKey: ['requirements', 'catalog', actor],
    queryFn: ({ signal }) => requirementApi.catalog(signal),
    enabled: Boolean(actor),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: query => query.state.data?.length === 0 ? 15_000 : false,
  })
}
