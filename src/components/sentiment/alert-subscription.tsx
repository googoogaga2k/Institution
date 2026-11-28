import { BellRing } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, useSyncExternalStore } from 'react'
import { Switch } from '@/components/ui/checkbox'
import { Popover } from '@/components/ui/popover'
import { toast } from '@/components/ui/sonner'
import { session } from '@/lib/session'
import {
  sentimentApi,
  sentimentKeys,
  SENTIMENT_ALERT_RULES_FALLBACK,
  type SentimentAlertRule,
} from '@/lib/sentiment-api'

/** 舆情预警订阅：规则来自后端，接口未就绪时用同口径 fallback。 */
export function AlertSubscription({ sample }: { sample: boolean }) {
  const account = useSyncExternalStore(session.subscribe, session.get)?.account
  const client = useQueryClient()
  const [draft, setDraft] = useState<Record<string, boolean>>({})
  const rules = useQuery({
    queryKey: sentimentKeys.alertRules(account?.id, sample),
    queryFn: ({ signal }) => sentimentApi.alertRules(sample, signal),
    enabled: Boolean(account),
    retry: false,
    staleTime: 60_000,
  })
  const list = rules.data ?? SENTIMENT_ALERT_RULES_FALLBACK
  const isOn = (rule: SentimentAlertRule) => draft[rule.key] ?? rule.enabled
  const save = useMutation({
    mutationFn: ({ key, enabled }: { key: SentimentAlertRule['key']; enabled: boolean }) =>
      sentimentApi.setAlertRule(sample, key, enabled),
    onSuccess: () => client.invalidateQueries({ queryKey: sentimentKeys.alertRules(account?.id, sample) }),
    onError: () => toast.error('订阅设置未保存，请稍后重试'),
  })
  const active = list.filter(isOn).length

  return (
    <Popover
      align="end"
      contentClassName="w-80"
      trigger={
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-foreground/15 hover:text-foreground"
        >
          <BellRing size={14} aria-hidden />
          订阅预警{active ? ` ${active}` : ''}
        </button>
      }
      content={
        <div className="space-y-3">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold">舆情预警订阅</p>
            <p className="text-xs text-ink-tertiary">触发后通过站内通知提醒</p>
          </div>
          <ul className="space-y-3">
            {list.map(rule => (
              <li key={rule.key} className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium">{rule.label}</p>
                  <p className="text-[11px] leading-snug text-ink-tertiary">{rule.description}</p>
                </div>
                <Switch
                  size="sm"
                  checked={isOn(rule)}
                  label={rule.label + '订阅开关'}
                  isLabelHidden
                  onChange={enabled => {
                    setDraft(current => ({ ...current, [rule.key]: enabled }))
                    save.mutate({ key: rule.key, enabled })
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      }
    />
  )
}
