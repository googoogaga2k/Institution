import { Token } from '@/components/ui/badge'
import { Tooltip } from '@/components/ui/tooltip'
import { DetailLink } from '@/components/layout/breadcrumbs'
import { dataTableLink } from '@/components/layout/data-page'
import type { CreatorPost, CreatorRow } from '@/lib/creator-api'
import { CREATOR_OPERATION_COLORS, CREATOR_OPERATION_LABELS } from '@/lib/creator-labels'
import { Amount } from '@/components/metric-strip'

export function CreatorActivityCell({ creatorId, operation, post }: {
  creatorId: string
  operation: CreatorRow['latestOperation']
  post?: CreatorPost
}) {
  const kind = operation?.type as keyof typeof CREATOR_OPERATION_LABELS
  const fund = operation?.fundName || operation?.fundCode
  const target = operation?.targetFundName || operation?.targetFundCode
  const subject = target && fund ? fund + ' → ' + target : fund || target
  const title = post?.title?.trim() || '查看最新内容'
  const amount = operation?.amount == null ? null : Number(operation.amount)

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {operation && (
        <div className="flex min-w-0 flex-col gap-0.5">
          <Tooltip content={subject || undefined}>
            <DetailLink to="/creators/$creatorId" params={{ creatorId }} search={{ kind: 'ops', span: 30 }}
              aria-label={subject ? '查看近期实盘操作：' + subject : '查看近期实盘操作'}
              className={dataTableLink + ' block min-w-0 truncate font-medium'}>{subject || '查看操作'}</DetailLink>
          </Tooltip>
          <div className="flex items-center gap-2">
            <Token label={CREATOR_OPERATION_LABELS[kind] ?? '操作'} color={CREATOR_OPERATION_COLORS[kind]} size="sm" />
            {amount !== null && Number.isFinite(amount) && <span className="font-medium tabular"><Amount value={amount} /></span>}
            {post && <Tooltip content={title}>
              <DetailLink to="/creators/$creatorId" params={{ creatorId }} search={{ kind: 'posts', span: 30 }}
                aria-label={'查看达人内容：' + title} className={dataTableLink + ' shrink-0'}>内容</DetailLink>
            </Tooltip>}
            {operation.date && <span className="shrink-0 text-xs text-ink-secondary tabular">
              <time dateTime={operation.date} title={operation.date}>{operation.date.slice(5)}</time>
            </span>}
          </div>
        </div>
      )}
      {post && !operation && (
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex shrink-0"><Token label="内容" color="gray" size="sm" /></span>
          <Tooltip content={title}>
            <DetailLink to="/creators/$creatorId" params={{ creatorId }} search={{ kind: 'posts', span: 30 }}
              aria-label={'查看达人内容：' + title}
              className={dataTableLink + ' min-w-0 truncate'}>{title}</DetailLink>
          </Tooltip>
        </div>
      )}
      {!operation && !post && (
        <DetailLink to="/creators/$creatorId" params={{ creatorId }} search={{ kind: 'ops' }}
          className={dataTableLink + ' text-xs'}>查看动态</DetailLink>
      )}
    </div>
  )
}
