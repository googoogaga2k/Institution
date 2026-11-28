import {useQuery} from '@tanstack/react-query'
import {Link} from '@tanstack/react-router'
import {useState} from 'react'
import {ClipboardList} from 'lucide-react'
import {productOptionQuery,requirementApi} from '@/lib/requirement-api'
import {activeCommission,commissionQueues,nextHandler} from '@/lib/commission-queue'
import {CommissionQueue} from './commission-queue'
import {PanelFeedback} from './data-state'
import {Skeleton} from './page-skeleton'
import {Button} from './ui/button'
import {Dialog, DialogHeader} from './ui/dialog'

export function ProductCommissions({actor,code,name}:{actor:string;code:string;name:string}) {
  const [open,setOpen]=useState(false)
  const options=useQuery(productOptionQuery(actor))
  const share=options.data?.find(item=>item.code===code)
  const orders=useQuery({queryKey:['requirements','workspace',actor],queryFn:({signal})=>requirementApi.workspace(signal),enabled:!!share})
  if (options.isSuccess && !share) return null
  const rows=share ? (orders.data ?? []).filter(row=>row.request.product_share_ids.includes(share.id)) : []
  const active=rows.filter(row=>activeCommission(row.status))
  const ready=orders.isSuccess && !!share
  return <Dialog label="本份额委托" isOpen={open} onOpenChange={setOpen} width="44rem"
    trigger={<Button variant="secondary" size="sm" className="shrink-0" label="本份额委托" icon={<ClipboardList size={14} aria-hidden/>}
      endContent={ready && <span className="figure rounded bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary" aria-label={active.length + ' 项进行中委托'}>{active.length}</span>}/>}>
    <DialogHeader title="本份额委托" subtitle={name} onOpenChange={setOpen}/>
    <div className="min-h-0 overflow-auto p-4 sm:p-5">
      {options.isError || orders.isError ? <PanelFeedback title="本份额委托加载失败" onRetry={()=>void (options.isError?options.refetch():orders.refetch())}/>
        : !ready ? <Skeleton className="h-24"/>
        : <div className="grid gap-3 sm:grid-cols-2">
          <section className="min-w-0 space-y-2 rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-semibold">进行中委托 <span className="figure ml-1 text-ink-secondary">{active.length}</span></h3>
            {active.length ? <ul className="divide-y divide-border">{active.map(row=><li key={row.request.id}>
              <Link to="/account" search={{id:row.request.id}} className="flex justify-between gap-3 py-2 text-sm hover:text-primary">
                <span>{row.request.title}</span><small className="shrink-0 text-ink-secondary">{nextHandler(row.status)}</small>
              </Link>
            </li>)}</ul> : <p className="text-sm text-muted-foreground">暂无进行中委托</p>}
          </section>
          <CommissionQueue kind="released" rows={commissionQueues(rows).released}/>
        </div>}
    </div>
  </Dialog>
}
