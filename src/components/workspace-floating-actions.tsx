import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { Bell, SquarePen } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { Button, IconButton } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useCompare } from '@/lib/compare'
import { isProductEvidenceRef, productPlatformName, sentimentApi, sentimentKeys, type ProductFilters } from '@/lib/sentiment-api'
import { session } from '@/lib/session'

const filters: ProductFilters = { view: 'company', span: 7, page: 1, sample: false }
const floatingButton = 'size-12 rounded-full shadow-lg'

function readSeen(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter((ref): ref is string => typeof ref === 'string') : []
  } catch {
    return []
  }
}

function SentimentBell({ actor, storageKey }: { actor: string; storageKey: string }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => readSeen(storageKey))
  const posts = useQuery({
    queryKey: sentimentKeys.platformPosts(actor, filters),
    queryFn: ({ signal }) => sentimentApi.platformPosts(filters, signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
  const items = posts.data?.items
  const unread = items?.some(item => !seen.includes(item.ref)) ?? false
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setSeen(readSeen(storageKey))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [storageKey])
  useEffect(() => {
    if (!open || !posts.isSuccess || !unread || !items) return
    const next = [...new Set([...items.map(item => item.ref), ...readSeen(storageKey), ...seen])].slice(0, 1000)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      /* 会话内仍可记住已读。 */
    }
    setSeen(next)
  }, [items, open, posts.isSuccess, seen, storageKey, unread])
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        <IconButton
          label={unread ? '舆情提醒，有未读舆情' : '舆情提醒'}
          variant="secondary"
          className={floatingButton + ' relative border border-border bg-card'}
          icon={
            <>
              <Bell size={20} />
              {unread && <i aria-hidden className="absolute top-2 right-2.5 size-2 rounded-full bg-destructive ring-2 ring-background" />}
            </>
          }
        />
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-[min(24rem,90vw)] p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">最新舆情</span>
            <Link
              to="/sentiment"
              search={{ view: 'company', span: 7, sample: false }}
              onClick={() => setOpen(false)}
              className="text-sm text-primary underline-offset-4 hover:underline"
            >
              查看全部
            </Link>
          </div>
          {posts.isError ? (
            <Button variant="ghost" label="舆情加载失败，重试" onClick={() => void posts.refetch()} />
          ) : posts.isPending ? (
            <span role="status" className="text-xs text-ink-secondary">
              正在加载舆情
            </span>
          ) : !items?.length ? (
            <DataPlaceholder size="compact" title="近 7 天暂无本公司舆情" />
          ) : (
            <ul className="max-h-72 divide-y divide-border overflow-y-auto">
              {items.map(item => (
                <li key={item.ref} className="flex flex-col gap-1 py-3">
                  <span className="line-clamp-2 text-sm font-semibold text-foreground">
                    {item.title || item.summary || '舆情帖子'}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-ink-secondary">
                      {[productPlatformName(item.platform), item.publishedAt?.slice(0, 10)].filter(Boolean).join(' · ')}
                    </span>
                    {isProductEvidenceRef(item.ref) && (
                      <Link
                        to="/account"
                        search={{ create: true, evidence: item.ref, subject: item.title ?? undefined }}
                        onClick={() => setOpen(false)}
                        className="text-xs text-primary hover:underline"
                      >
                        引用下单
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function WorkspaceFloatingActions() {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const location = useRouterState({ select: state => state.location })
  const navigate = useNavigate()
  const compare = useCompare()
  const { pathname, search } = location
  const hasDock = compare.length > 0 && !['/creators', '/peers', '/fund-compare'].includes(pathname)
  const createHere = pathname === '/account' && !search.id && !search.create && (!search.view || search.view === 'orders')
  const hasStickyBottomCta = pathname.startsWith('/content-services/')
  if (!account) return null
  const key = 'lktc.sentiment.read.' + account.customerId + '.' + account.id
  return (
    <div
      className={
        'fixed right-4 z-30 flex flex-col gap-2 print:hidden sm:right-5 ' +
        (hasDock
          ? 'bottom-[calc(5rem+env(safe-area-inset-bottom,0px))]'
          : hasStickyBottomCta
            ? 'max-sm:bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5'
            : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))]')
      }
    >
      <SentimentBell key={key} actor={account.id} storageKey={key} />
      {createHere && (
        <IconButton
          label="选择内容服务"
          variant="primary"
          className={floatingButton}
          icon={<SquarePen size={21} />}
          onClick={() => void navigate({ to: '/account', search: { create: true } })}
        />
      )}
    </div>
  )
}
