import { useLocation, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, Building2, Check, ChevronRight, Compass, Landmark, Layers, Loader2, Star, UserRound } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { overlaySize } from '@/components/layout/overlay-size'
import { Button } from '@/components/ui/button'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Kbd } from '@/components/ui/kbd'
import { pcRequest } from '@/lib/api'
import { creatorDisplayName } from '@/lib/creator-labels'
import { COMPARE_MAX, compare, useCompare } from '@/lib/compare'
import { useFavoriteToggle } from '@/lib/favorites'
import { useKeywordInput } from '@/lib/hooks/use-keyword-input'
import { NAV } from '@/lib/navigation'
import { session } from '@/lib/session'
import type { Breadcrumb } from './layout/breadcrumbs'

const BASE = '/portal/pc'
const SEARCH_LABEL = '搜索委托、稿件、报告、基金或达人'
const OPEN_FUND = 'fund-action:open'
const SEP = '\u001f'

type SearchHit = { kind: string; id: string; name: string; hint: string }
type PaletteHit = {
  id: string
  label: string
  kindLabel: string
  hint: string
  fundCode?: string
}
type FundHit = { id: string; code: string; name: string }

const PAGE_ITEMS = [...NAV, { to: '/favorites', label: '我的收藏' }] as const
const hitIcons = { 基金: Landmark, 公司: Building2, 达人: UserRound, 委托: Compass, 稿件: Compass, 报告: Compass, 页面: Compass }
type PagePath = (typeof PAGE_ITEMS)[number]['to']

function pageHits(keyword: string): PaletteHit[] {
  const needle = keyword.toLowerCase()
  const month = /^(?:(\d{4})[年-])?(0?[1-9]|1[0-2])月?\s*(?:履约)?月报$/.exec(needle)
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  if (month || /^(?:本月)?(?:履约)?月报$/.test(needle)) {
    const period = month ? (month[1] || today.slice(0, 4)) + '-' + month[2].padStart(2, '0') : today.slice(0, 7)
    return [{ id: 'monthly' + SEP + period, label: period + ' 月度交付报告', kindLabel: '报告', hint: '打开本公司月报' }]
  }
  return PAGE_ITEMS.filter(item => !needle || item.label.toLowerCase().includes(needle)).map(item => ({
    id: `nav${SEP}${item.to}`,
    label: item.label,
    kindLabel: '页面',
    hint: item.to,
  }))
}

function entityHit(hit: SearchHit): PaletteHit {
  const kindLabel =
    ({ fund: '基金', company: '公司', creator: '达人', requirement: '委托', version: '稿件', report: '报告' } as Record<
      string,
      string
    >)[hit.kind] || '页面'
  return {
    id: `${hit.kind}${SEP}${hit.id}`,
    label: hit.kind === 'creator' ? creatorDisplayName(hit.name, hit.id) : hit.name,
    kindLabel,
    hint: hit.kind === 'creator' ? '' : hit.hint,
    fundCode: hit.kind === 'fund' && /^\d{6}$/.test(hit.id) ? hit.id : undefined,
  }
}

function openHit(navigate: ReturnType<typeof useNavigate>, value: string, parents: Breadcrumb[]) {
  const state = { breadcrumbParents: parents }
  const splitAt = value.indexOf(SEP)
  if (splitAt < 0) return
  const kind = value.slice(0, splitAt)
  const id = value.slice(splitAt + 1)
  if (kind === 'monthly') {
    void navigate({ to: '/account', search: { view: 'orders', reportMonth: id }, state })
  } else if (['requirement', 'version', 'report'].includes(kind)) {
    const [order, version, file] = id.split('/')
    void navigate({ to: '/account', search: { id: order, version }, hash: file ? 'asset-' + file : '', state })
  } else if (kind === 'fund') {
    void navigate({ to: '/fund/$code', params: { code: id }, state })
  } else if (kind === 'company') {
    void navigate({ to: '/company/$owner', params: { owner: id }, state })
  } else if (kind === 'creator') {
    void navigate({ to: '/creators/$creatorId', params: { creatorId: id }, state })
  } else if (kind === 'nav' && PAGE_ITEMS.some(item => item.to === id)) {
    void navigate({ to: id as PagePath })
  }
}

function FundActions({ fund, onOpen, onBack }: { fund: FundHit; onOpen: () => void; onBack: () => void }) {
  const favorite = useFavoriteToggle('fund', fund.code)
  const comparisons = useCompare()
  const inCompare = comparisons.some(item => item.kind === 'fund' && item.id === fund.code)
  const compareFull = !inCompare && comparisons.length >= COMPARE_MAX
  const favoriteLabel = favorite.pending ? '收藏处理中…' : favorite.active ? '已收藏'
    : favorite.loadFailed ? '重试读取收藏' : favorite.failed ? '重试收藏' : '收藏'

  function addToCompare() {
    if (compare.has('fund', fund.code)) return
    compare.toggle({ kind: 'fund', id: fund.code, name: fund.name, sub: fund.code })
  }

  return (
    <CommandGroup heading="基金快捷操作">
      <CommandItem value={OPEN_FUND} onSelect={onOpen}>
        <ArrowUpRight size={15} aria-hidden />
        打开详情
      </CommandItem>
      <CommandItem value="fund-action:favorite" disabled={favorite.pending || favorite.active}
        onSelect={() => favorite.add({ name: fund.name, sub: fund.code })}>
        {favorite.active && !favorite.pending ? <Check size={15} aria-hidden /> : <Star size={15} aria-hidden />}
        {favoriteLabel}
      </CommandItem>
      <CommandItem value="fund-action:compare" disabled={inCompare || compareFull} onSelect={addToCompare}>
        {inCompare ? <Check size={15} aria-hidden /> : <Layers size={15} aria-hidden />}
        {inCompare ? '已加入对比' : compareFull ? `对比篮已满（${COMPARE_MAX} 项）` : '加入对比'}
      </CommandItem>
      <CommandItem value="fund-action:back" onSelect={onBack}>
        <ArrowLeft size={15} aria-hidden />
        返回搜索结果
      </CommandItem>
    </CommandGroup>
  )
}


export function CommandPalette() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [fund, setFund] = useState<FundHit | null>(null)
  const [selection, setSelection] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<PaletteHit[]>(() => pageHits(''))
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const [attempt, setAttempt] = useState(0)
  const location = useLocation()
  const account = useSyncExternalStore(session.subscribe, session.get)?.account

  const { value, composing, reset, submit, onChange, onCompositionStart, onCompositionEnd } = useKeywordInput(
    query,
    next => {
      if (open) setQuery(next)
    },
  )

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next)
    if (!next) {
      reset()
      setQuery('')
      setFund(null)
      setSelection('')
      setItems(pageHits('').slice(0, 9))
      setBusy(false)
      setFailure('')
    }
  }, [reset])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const keyword = query.trim()
    const pages = pageHits(keyword)
    setFailure('')

    if (!keyword || pages[0]?.id.startsWith('monthly' + SEP)) {
      setItems(pages.slice(0, 9))
      setBusy(false)
      return () => controller.abort()
    }

    setBusy(true)
    void pcRequest<{ q: string; hits: SearchHit[] }>('/search', {
      base: BASE,
      params: { q: keyword },
      token: session.get()?.token,
      signal: controller.signal,
    })
      .then(data => {
        if (controller.signal.aborted) return
        setItems([...data.hits.map(entityHit), ...pages].slice(0, 12))
        setBusy(false)
      })
      .catch(error => {
        if (controller.signal.aborted) return
        void error
        setFailure(navigator.onLine ? '实体搜索暂时不可用' : '当前离线，仅可定位页面')
        setItems(pages.slice(0, 12))
        setBusy(false)
      })

    return () => controller.abort()
  }, [open, query, account, attempt])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return
      const combo = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      const target = event.target as HTMLElement | null
      const typing = target !== null && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      const slash = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey
      if (combo || slash) {
        event.preventDefault()
        changeOpen(combo ? !open : true)
      }
    }
    const onRequest = () => changeOpen(true)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('command-palette:open', onRequest)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('command-palette:open', onRequest)
    }
  }, [changeOpen, open])

  const openResult = (hitId: string) => {
    changeOpen(false)
    const parents = location.state.breadcrumbParents ?? []
    const nav = NAV.find(item => item.to === location.pathname)?.to ?? parents.at(-1)?.nav
    const label = document.querySelector('main h1')?.textContent || NAV.find(item => item.to === nav)?.label
    openHit(navigate, hitId, label ? [...parents, { label, href: location.href, nav }].slice(-8) : parents)
  }

  function selectResult(item: PaletteHit) {
    if (item.fundCode) {
      setFund({ id: item.id, code: item.fundCode, name: item.label })
      setSelection(OPEN_FUND)
      inputRef.current?.focus()
    } else {
      openResult(item.id)
    }
  }

  function backToResults() {
    if (!fund) return
    setFund(null)
    setSelection(fund.id)
    inputRef.current?.focus()
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={changeOpen}
      value={selection}
      onValueChange={setSelection}
      onEscapeKeyDown={event => {
        if (!fund || event.isComposing) return
        event.preventDefault()
        backToResults()
      }}
      title={fund ? '基金快捷操作' : SEARCH_LABEL}
      width={overlaySize.dialog.standard}
      shouldFilter={false}
    >
      <div className="relative">
        <CommandInput
          ref={inputRef}
          id="global-search"
          aria-label={fund ? '当前基金' : SEARCH_LABEL}
          placeholder={SEARCH_LABEL}
          value={fund ? fund.name + ' · ' + fund.code : value}
          readOnly={Boolean(fund)}
          className={fund ? 'cursor-default truncate font-semibold' : undefined}
          leading={fund && <Landmark className="size-4 shrink-0 text-ink-tertiary" aria-hidden />}
          onValueChange={fund ? undefined : onChange}
          onCompositionStart={fund ? undefined : onCompositionStart}
          onCompositionEnd={fund ? undefined : onCompositionEnd}
          onKeyDown={event => {
            if (fund || event.key !== 'Enter' || composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return
            if (value.trim() !== query || busy) {
              event.preventDefault()
              submit()
            }
          }}
        />
        {!fund && busy && (
          <Loader2
            size={15}
            aria-label="正在搜索"
            className="absolute top-1/2 right-4 -translate-y-1/2 animate-spin text-ink-tertiary"
          />
        )}
      </div>

      <CommandList>
        {fund ? (
          <FundActions key={fund.code} fund={fund} onOpen={() => openResult(fund.id)} onBack={backToResults} />
        ) : (
          <>
            {items.length === 0 && !busy && (
              <CommandEmpty>{failure || (query.trim() ? '没有匹配项' : '输入以搜索委托、稿件、报告、基金或达人')}</CommandEmpty>
            )}
            {items.length > 0 && (
              <CommandGroup heading={query.trim() ? '搜索结果' : '快速跳转'}>
                {items.map(item => {
                  const Icon = hitIcons[item.kindLabel as keyof typeof hitIcons] ?? Compass
                  return (
                    <CommandItem key={item.id} value={item.id} onSelect={() => selectResult(item)}>
                      <span className="flex shrink-0 items-center gap-1.5 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                        <Icon aria-hidden className="size-3.5" />
                        {item.kindLabel}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                      {item.hint && <span className="tabular shrink-0 text-xs text-ink-tertiary">{item.hint}</span>}
                      {item.fundCode && <ChevronRight size={14} className="shrink-0 text-ink-tertiary" aria-hidden />}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            )}
          </>
        )}
      </CommandList>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-4 py-2.5 text-xs text-ink-secondary">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1"><Kbd keys="up" /> <Kbd keys="down" /> 选择</span>
          <span className="inline-flex items-center gap-1"><Kbd keys="enter" /> {fund ? '执行' : '打开'}</span>
          <span className="inline-flex items-center gap-1"><Kbd keys="escape" /> {fund ? '返回' : '关闭'}</span>
        </div>
        {!fund && failure && (
          <div className="flex items-center gap-2">
            <span role="status" className="text-destructive">{failure}</span>
            <Button label="重试搜索" size="xs" variant="ghost" onClick={() => setAttempt(v => v + 1)} />
          </div>
        )}
      </footer>
    </CommandDialog>
  )
}
