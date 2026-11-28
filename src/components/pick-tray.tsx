import { useRouterState } from '@tanstack/react-router'
import { Check, Copy, ListPlus, Trash2 } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { DataPlaceholder } from '@/components/data-state'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toast } from '@/components/ui/sonner'
import { pickSourceLabel, picks } from '@/lib/picks'
import { cn } from '@/lib/utils'

export function PickTray() {
  const sample = useRouterState({ select: state => state.location.pathname === '/sentiment' && state.location.search.sample === true })
  const list = useSyncExternalStore(picks.subscribe, picks.get).filter(item => Boolean(item.sample) === sample)
  const trayLabel = sample ? '样例选题篮' : '选题篮'
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    const text = list
      .map(item => `${item.code && item.code !== item.name ? `${item.name}（${item.code}）` : item.name}｜${pickSourceLabel(item.source)}｜${item.note}`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success('已复制选题清单到剪贴板')
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
      toast.error('复制失败，请检查剪贴板权限')
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        <button
          type="button"
          aria-label={`${trayLabel}，${list.length} 条`}
          className={cn(
            'flex h-6 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs shadow-2xs transition-colors',
            list.length > 0
              ? 'border-primary/40 bg-primary/5 text-primary'
              : 'border-border bg-card text-muted-foreground hover:text-foreground',
          )}
        >
          <ListPlus className="size-3.5" aria-hidden />
          {list.length > 0 ? <span className="tabular">{list.length}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-xs font-medium">{trayLabel}</span>
          <span className="tabular text-xs text-muted-foreground">{list.length} 条</span>
        </div>
        {list.length === 0 ? (
          <div className="px-3 py-6 text-center">
            <DataPlaceholder size="compact" title="还没有加入任何线索" />
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground/70">
              在市场行情的板块表里点「加入选题」，线索会攒在这里，跨页保留。
            </p>
          </div>
        ) : (
          <>
            <ul className="max-h-[300px] overflow-y-auto py-1">
              {list.map(item => (
                <li key={item.key} className="flex items-start gap-2 px-3 py-1.5 transition-colors hover:bg-accent/50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm">{item.name}</div>
                    <div className="tabular mt-0.5 text-xs text-muted-foreground">
                      {item.code} · {pickSourceLabel(item.source)}
                    </div>
                    {item.note ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground/80">{item.note}</p> : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`从选题篮移除 ${item.name}`}
                    onClick={() => picks.remove(item.key)}
                    className="mt-0.5 shrink-0 cursor-pointer text-muted-foreground/60 transition-colors hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-1.5 border-t border-border px-2 py-1.5">
              <button
                type="button"
                onClick={() => void copy()}
                className="flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied ? '已复制' : '复制清单'}
              </button>
              <button
                type="button"
                onClick={() => {
                  picks.clear(sample)
                  setOpen(false)
                }}
                className="ml-auto cursor-pointer rounded-sm px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-destructive"
              >
                清空
              </button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function PickButton({ pick }: { pick: Parameters<typeof picks.toggle>[0] }) {
  const picked = useSyncExternalStore(picks.subscribe, picks.get).some(item => item.key === pick.key)
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={picked ? `移出选题 ${pick.name}` : `加入选题 ${pick.name}`}
      title={picked ? '已在选题篮' : '加入选题'}
      onClick={event => {
        event.stopPropagation()
        event.preventDefault()
        picks.toggle(pick)
        toast.success(picked ? `已移出 ${pick.name}` : `已加入选题篮：${pick.name}`)
      }}
      className={cn(
        'grid size-6 cursor-pointer place-items-center rounded-sm transition-colors',
        picked ? 'text-primary' : 'text-muted-foreground/45 hover:text-primary',
      )}
    >
      {picked ? <Check className="size-3.5" aria-hidden /> : <ListPlus className="size-3.5" aria-hidden />}
    </button>
  )
}
