import { MonthlyFulfilment, currentReportMonth } from '@/components/monthly-fulfilment'
import { useCreatorPortraits } from '@/lib/creator-portraits'
import { PlatformIdentity } from '@/components/platform-icon'
import { DeliveryPreview } from '@/components/delivery-preview'
import { useCallback, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { nextHandler, commissionQueues, monthlyOrders, monthlyStages, type QueueName } from '@/lib/commission-queue'
import { CommissionQueue } from '@/components/commission-queue'
import { useQuery } from '@tanstack/react-query'
import { PersonAvatar } from '@/components/person-avatar'
import { Tab, TabList } from '@/components/ui/tabs'
import { Button, IconButton } from '@/components/ui/button'
import { Table, proportional, type TableColumn, type TablePlugin } from '@/components/ui/data-table'
import { TextInput } from '@/components/ui/input'
import { ArrowUpRight, Search, X } from 'lucide-react'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { Layout, LayoutContent, LayoutHeader, LayoutPanel } from '@/components/ui/layout'
import { ResizeHandle, useResizable } from '@/components/ui/resizable'
import { Skeleton, TableRowsSkeleton } from '@/components/page-skeleton'
import { CREATOR_RATING_LABELS } from '@/lib/creator-labels'
import { productOptionQuery, requirementApi, requirementDetailQuery, type OrderRow, type Supplier } from '@/lib/requirement-api'

export const phase: Record<string, string> = {
  pending: '待受理', making: '制作中', revising: '修改中', awaiting_confirmation: '待客户确认', awaiting_publication: '待登记发布', delivered: '已交付', closed: '已关闭',
}
export const money = (value: string | number | null) => value == null ? '未约定' : '¥' + Number(value).toLocaleString('zh-CN')

function phaseTone(status: string) {
  if (status === 'revising' || status === 'awaiting_confirmation') return 'bg-pending text-pending-foreground'
  if (status === 'delivered') return 'bg-negative/12 text-negative'
  if (status === 'closed') return 'bg-muted text-ink-tertiary'
  return 'border border-border bg-muted text-foreground/80'
}

export function useSuppliers(actor?: string) {
  return useQuery({ queryKey: ['requirements','suppliers',actor], queryFn: ({ signal }) => requirementApi.suppliers(signal) })
}
function useOrders(actor?: string) {
  return useQuery({ queryKey: ['requirements','workspace',actor], queryFn: ({ signal }) => requirementApi.workspace(signal) })
}
function Fail({ error, retry }: { error: Error; retry: () => void }) {
  return <PanelFeedback title={error.message} onRetry={retry} />
}
type InboxTab = { value: string; label: string; count: number }

function Inbox<T extends { id: string }>({ label, tabs, tab, onTab, keyword, onKeyword, placeholder, columns, rows,
  chosenId, onSelect, renderDetail, detailTitle, empty, unit, listWidthLimit }: {
  label: string; tabs: InboxTab[]; tab: string; onTab: (value: string) => void
  keyword: string; onKeyword: (value: string) => void; placeholder: string
  columns: TableColumn<T>[]; rows: T[]; chosenId: string | null | undefined; onSelect: (id: string | null) => void
  renderDetail: (selected: T) => ReactNode; detailTitle: string; empty: string; unit: string; listWidthLimit?: number
}) {
  const panelId = useId()
  const surface = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const node = surface.current
    if (!node) return
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const compact = width < 900
  const selected = chosenId === null ? undefined : rows.find(row => row.id === chosenId) ?? (compact ? undefined : rows[0])
  const userResized = useRef(false)
  const placingPane = useRef(false)
  const recordResize = useCallback(() => {
    if (!placingPane.current) userResized.current = true
  }, [])
  const pane = useResizable({
    defaultSize: 460, minSize: 440, maxSize: width ? Math.max(440, width - 300) : undefined, onSizeChange: recordResize,
  })
  const resize = pane.resize
  useLayoutEffect(() => {
    if (compact || userResized.current) return
    placingPane.current = true
    const preferredList = Math.round(width * 0.42)
    resize(width - Math.min(preferredList, listWidthLimit ?? preferredList))
    placingPane.current = false
  }, [compact, resize, width, listWidthLimit])
  const showDetailOnly = compact && !!selected
  const listWidth = width - (!compact && selected ? pane.size : 0)
  const visibleColumns: TableColumn<T>[] = listWidth >= 620 ? columns : [{
    key: 'summary', header: columns[0].header,
    renderCell: item => <div className="flex flex-col gap-1">
      {columns[0].renderCell?.(item)}
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {columns.slice(1).map(col => <span key={col.key} className="text-xs text-ink-secondary">{col.renderCell?.(item)}</span>)}
      </div>
    </div>,
  }]
  const rowPlugin: TablePlugin<T> = {
    rowModel: 'flat',
    transformBodyRow(props, row) {
      const isSelected = selected?.id === row.id
      return {
        ...props,
        htmlProps: {
          ...props.htmlProps,
          className: [
            props.htmlProps.className,
            'cursor-pointer transition-colors',
            isSelected ? 'bg-primary/8 font-medium' : 'hover:bg-muted/40',
          ].join(' '),
          onClick: event => {
            if (!(event.target instanceof Element && event.target.closest('button, a'))) onSelect(row.id)
          },
        },
      }
    },
  }
  const detail = selected && (
    <div className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between border-b border-border/70 pb-3">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground">{detailTitle}</span>
        <IconButton label="关闭详情，返回列表" icon={<X size={16} />} variant="ghost" size="sm" onClick={() => onSelect(null)} />
      </div>
      {renderDetail(selected)}
    </div>
  )
  const filtered = !!keyword || tab !== tabs[0].value

  return (
    <section
      ref={surface}
      aria-label={label}
      className="h-[calc(100dvh-var(--app-bar)-10.5rem)] min-h-80 min-w-0 overflow-hidden rounded-2xl border border-border/75 bg-card lg:h-[calc(100dvh-var(--app-bar)-4rem)] lg:min-h-96"
    >
      <Layout
        height="fill"
        header={showDetailOnly ? undefined : (
          <LayoutHeader padding={0} className="border-b border-border/70 bg-card px-4 py-3">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TextInput label={placeholder} isLabelHidden placeholder={placeholder} value={keyword} onChange={onKeyword} startIcon={<Search size={16} />} />
                <span className="text-xs font-medium text-muted-foreground">{rows.length} {unit}</span>
              </div>
              <TabList aria-label={label + '状态筛选'} value={tab} onChange={onTab} size="sm" overflow="scroll">
                {tabs.map(item => <Tab key={item.value} id={panelId + '-' + item.value} panelId={panelId}
                  value={item.value} label={item.label} endContent={item.count > 0 ? String(item.count) : undefined} />)}
              </TabList>
            </div>
          </LayoutHeader>
        )}
        content={
          <LayoutContent id={panelId} role={showDetailOnly ? undefined : 'tabpanel'}
            aria-labelledby={showDetailOnly ? undefined : panelId + '-' + tab} tabIndex={showDetailOnly ? undefined : 0}
            padding={showDetailOnly ? 0 : 3} isScrollable>
            {showDetailOnly ? detail : rows.length ? (
              <Table
                data={rows}
                columns={visibleColumns}
                idKey="id"
                aria-label={label}
                density="balanced"
                dividers="rows"
                hasHover
                textOverflow="truncate"
                plugins={{ row: rowPlugin }}
              />
            ) : (
              <div className="flex min-h-72 flex-col justify-center p-6">
                <DataPlaceholder
                  title={empty}
                  actions={filtered ? <Button label="查看全部" variant="secondary" onClick={() => { onKeyword(''); onTab(tabs[0].value) }} /> : undefined}
                />
              </div>
            )}
          </LayoutContent>
        }
        end={!compact && selected ? (
          <>
            <ResizeHandle direction="horizontal" isReversed hasDivider pillPlacement="end" resizable={pane.props} label="调整详情宽度" />
            <LayoutPanel resizable={pane.props} role="complementary" label={detailTitle} padding={0}>{detail}</LayoutPanel>
          </>
        ) : undefined}
      />
    </section>
  )
}

const orderGroups = [
  { value:'all', label:'全部', states: [] },
  { value:'confirm', label:'待我确认', states: [] },
  { value:'processing', label:'处理中', states:['pending','making','revising','awaiting_confirmation','awaiting_publication'] },
  { value:'done', label:'稿件已交付', states:['delivered'] },
  { value:'closed', label:'已关闭', states:['closed'] },
]

function platformNames(names: string[]) {
  return names.length ? <span className="inline-flex flex-wrap gap-2">{names.map(name => <PlatformIdentity name={name} key={name}/>)}</span> : '未登记'
}

function DetailFields({ fields }: { fields: [string,ReactNode][] }) {
  return (
    <dl className="divide-y divide-border/70 rounded-xl border border-border/70 bg-muted/20 px-4 text-sm">
      {fields.map(([key, value]) => (
        <div key={key} className="flex items-baseline justify-between gap-4 py-3">
          <dt className="shrink-0 text-xs text-muted-foreground">{key}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function OrderOutputs({ id, actor }: { id: string; actor?: string }) {
  const result = useQuery(requirementDetailQuery(id, actor))
  if (result.isPending) return <Skeleton aria-label="正在加载交付物" className="h-16" />
  if (result.isError) return <Fail error={result.error} retry={() => void result.refetch()} />
  const outputs = result.data.deliverables.filter(item => item.body?.trim() || item.files.length > 0)
  if (!outputs.length) return null
  return (
    <section aria-label="交付物预览" className="min-w-0 rounded-xl border border-border/70 bg-muted/20 p-4">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-sm font-semibold">交付物预览</h3>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{outputs.length} 份</span>
      </div>
      <div className="divide-y divide-border/70">
        {outputs.map(item => (
          <article key={item.contentId ?? item.slotId} className="flex min-w-0 flex-col gap-2 py-3 first:pt-1 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-sm">{item.title || item.name || '交付物'}</strong>
              {item.versionNo != null && <span className="text-xs text-muted-foreground">v{item.versionNo}</span>}
            </div>
            <DeliveryPreview delivery={item} />
          </article>
        ))}
      </div>
    </section>
  )
}

export function Orders({ actor, initialGroup, reportMonth }: { actor?: string; initialGroup?: string; reportMonth?: string }) {
  const query = useOrders(actor)
  const products = useQuery(productOptionQuery(actor))
  const [keyword,setKeyword] = useState('')
  const [group,setGroup] = useState(initialGroup === 'confirm' ? 'confirm' : 'all')
  const [id,setId] = useState<string | null>()
  if (query.isPending) return <TableRowsSkeleton/>
  if (query.isError) return <Fail error={query.error} retry={() => void query.refetch()} />
  const all = monthlyOrders(query.data, initialGroup)
  const stage = monthlyStages.find(item=>item.key===initialGroup)
  const shareNames = new Map(products.data?.map(item=>[item.id,[item.shareName || item.productName,item.code].join(' ')]))
  const productText = (row: OrderRow) => row.request.product_share_ids.map(id=>shareNames.get(id)).filter(Boolean).join('、')
  if (reportMonth) {
    return (
      <section className="space-y-4">
        <Link to="/account" search={{ view: 'orders' }} className="inline-flex text-sm font-medium text-primary hover:underline">
          ← 返回全部委托
        </Link>
        <MonthlyFulfilment actor={actor} initialMonth={reportMonth} />
      </section>
    )
  }
  if (initialGroup && ['confirm','due','released'].includes(initialGroup)) return <section className="space-y-4">
    <Link to="/account" search={{view:'orders'}} className="text-sm text-primary">返回全部委托</Link>
    <CommissionQueue kind={initialGroup as QueueName} rows={commissionQueues(all)[initialGroup as QueueName]}/>
  </section>
  const matches = (row: OrderRow, key: string) => key === 'all' || (key === 'confirm' && row.pending?.length > 0)
    || !!orderGroups.find(g => g.value === key)?.states.includes(row.status)
  const rows = all.filter(row => matches(row, group) && [row.request.title,row.request.requirement_no,row.request.order_brief?.category,productText(row)]
    .some(value => value?.toLowerCase().includes(keyword.trim().toLowerCase()))).map(row => ({...row,id:row.request.id}))
  const columns: TableColumn<(typeof rows)[number]>[] = [
    {
      key:'title', header:'委托', width:proportional(3),
      renderCell: row => (
        <button type="button" className="block max-w-full text-left" onClick={() => setId(row.id)}>
          <strong className="block truncate text-sm font-medium">{row.request.title}</strong>
          <small className="text-xs text-muted-foreground">{[row.request.requirement_no,productText(row)].filter(Boolean).join(' · ')}</small>
        </button>
      ),
    },
    {
      key:'status', header:'进度',
      renderCell: row => (
        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${phaseTone(row.status)}`}>
          {nextHandler(row.status)}
        </span>
      ),
    },
    { key:'deadline', header:'交付日期', align:'end', renderCell: row => <span className="tabular text-xs text-muted-foreground">{row.request.deadline || '待约定'}</span> },
  ]
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm">
        <span className="font-medium text-foreground">当期月度交付报告</span>
        <Link to="/account" search={{ view: 'orders', reportMonth: currentReportMonth() }} className="font-medium text-primary hover:underline">
          打开 {currentReportMonth()} 月度报告 →
        </Link>
      </div>
      {stage && <header className="mb-2 flex items-center gap-4"><h2>本月到期 · {stage.label}</h2><Link to="/account" search={{view:'orders'}} className="text-sm text-primary">返回全部委托</Link></header>}<Inbox
      label="委托"
      listWidthLimit={356}
      tabs={orderGroups.map(g => ({ ...g, count: all.filter(row => matches(row, g.value)).length }))}
      tab={group}
      onTab={value => { setGroup(value); setId(undefined) }}
      keyword={keyword}
      onKeyword={setKeyword}
      placeholder="搜索产品、标题、单号或类型"
      rows={rows}
      columns={columns}
      chosenId={id}
      onSelect={setId}
      unit="单"
      detailTitle="委托摘要"
      empty={all.length ? '没有匹配的委托' : '暂无委托'}
      renderDetail={selected => {
        const request = selected.request
        return (
          <div className="flex flex-col gap-4">
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="tabular text-xs text-ink-tertiary">{request.requirement_no}</span>
                <span className={`rounded px-2 py-0.5 text-xs font-medium ${phaseTone(selected.status)}`}>
                  {phase[selected.status] || selected.status}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold text-foreground">{request.title}</h2>
              {request.description && <p className="mt-2 text-xs leading-relaxed text-foreground/72 sm:text-sm">{request.description}</p>}
            </div>

            {request.project_id && <OrderOutputs key={request.id} id={request.id} actor={actor} />}

            <DetailFields fields={[
              ['接单方', request.order_brief?.assignedSupplier || '由后台安排'],
              ['约定交付物', request.order_brief?.deliverable || '待约定'],
              ['期望交付日期', request.deadline || '待约定'],
              ...(request.budget == null ? [] : [['参考预算', money(request.budget)] as [string, string]]),
            ]} />

            <Link
              to="/account"
              search={{ id: request.id }}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 self-start rounded-xl bg-foreground px-4 text-xs font-semibold text-background transition hover:opacity-90 sm:text-sm"
            >
              查看委托详情 <ArrowUpRight size={15} />
            </Link>
          </div>
        )
      }}
    /></>
  )
}

export function Resources({ actor }: { actor?: string }) {
  const query = useSuppliers(actor)
  const portraits = useCreatorPortraits((query.data ?? []).map(row => row.id.replace(/^kol-/, '')))
  const [platform,setPlatform] = useState('全部平台')
  const [keyword,setKeyword] = useState('')
  const [id,setId] = useState<string | null>()
  if (query.isPending) return <TableRowsSkeleton/>
  if (query.isError) return <Fail error={query.error} retry={() => void query.refetch()} />
  const all = query.data
  const platforms = ['全部平台', ...new Set(all.flatMap(row => row.platforms))]
  const inPlatform = (row: Supplier, tab: string) => tab === '全部平台' || row.platforms.includes(tab)
  const rows = all.filter(row => inPlatform(row,platform) && [row.name,row.specialty].some(value => value?.includes(keyword.trim())))
  const columns: TableColumn<Supplier>[] = [
    {
      key:'name', header:'达人', width:proportional(2),
      renderCell: row => (
        <button type="button" onClick={() => setId(row.id)} className="flex max-w-full items-center gap-3 text-left">
          <PersonAvatar name={row.name} src={portraits[row.id.replace(/^kol-/, '')]} />
          <span className="truncate font-medium">{row.name}</span>
        </button>
      ),
    },
    { key:'platform', header:'平台', renderCell: row => platformNames(row.platforms) },
    { key:'specialty', header:'擅长赛道', renderCell: row => row.specialty || '—' },
  ]
  return (
    <Inbox
      label="可接单达人"
      tabs={platforms.map(value => ({ value, label: value, count: all.filter(row => inPlatform(row, value)).length }))}
      tab={platform}
      onTab={value => { setPlatform(value); setId(undefined) }}
      keyword={keyword}
      onKeyword={setKeyword}
      placeholder="搜索达人或赛道"
      rows={rows}
      columns={columns}
      chosenId={id}
      onSelect={setId}
      unit="位达人"
      detailTitle="达人详情"
      empty={keyword.trim() ? '没有匹配的达人' : '暂无已开通接单的达人'}
      renderDetail={selected => (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
            <PersonAvatar name={selected.name} src={portraits[selected.id.replace(/^kol-/, '')]} />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">{selected.name}</h2>
              <p className="mt-0.5 text-xs text-foreground/72">
                {selected.rating ? CREATOR_RATING_LABELS[selected.rating] || selected.rating : '已开通内容接单'}
              </p>
            </div>
          </div>
          <DetailFields fields={[
            ['入驻平台', platformNames(selected.platforms)],
            ['擅长赛道', selected.specialty || '未登记'],
            ...(selected.rating ? [['运营评级', CREATOR_RATING_LABELS[selected.rating] || selected.rating] as [string,string]] : []),
          ]} />
        </div>
      )}
    />
  )
}
