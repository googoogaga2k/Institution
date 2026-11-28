import { SlidersHorizontal } from 'lucide-react'
import type { TableColumnLayout } from '@/components/ui/data-table'
import { SortableFields } from '@/components/ui/sortable-fields'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { InfoTip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export type ColumnSettingOption = {
  key: string
  label: string
  locked?: boolean
}

export type ColumnSettingsProps = {
  options: readonly ColumnSettingOption[]
  hiddenKeys: ReadonlySet<string>
  onToggle: (key: string) => void
  onReset?: () => void
  onReorder?: (keys: string[]) => void
  hasCustomLayout?: boolean
}

/** 表格「字段设置」持久化状态钩子：各榜单按需接入，零侵入复用 */
export function useColumnSettings(storageKey: string, defaultHidden: readonly string[] = []) {
  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(`lktc.cols.${storageKey}`)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (Array.isArray(parsed)) return new Set(parsed.filter((item): item is string => typeof item === 'string'))
      }
    } catch {
      /* 忽略存储受限环境 */
    }
    return new Set(defaultHidden)
  })

  const persist = (next: Set<string>) => {
    setHiddenKeys(next)
    try {
      localStorage.setItem(`lktc.cols.${storageKey}`, JSON.stringify([...next]))
    } catch {
      /* 当前会话仍保持列显隐 */
    }
  }

  return {
    hiddenKeys,
    onToggle: (key: string) => {
      const next = new Set(hiddenKeys)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      persist(next)
    },
    onReset: () => persist(new Set(defaultHidden)),
  }
}

type SavedColumnLayout = { order: string[]; widths: Record<string, number> }

function readColumnLayout(key: string): SavedColumnLayout {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<SavedColumnLayout> | null
    if (saved) {
      const order = Array.isArray(saved.order) ? [...new Set(saved.order.filter(item => typeof item === 'string'))] : []
      const widths = Object.fromEntries(Object.entries(saved.widths ?? {}).filter(([, value]) => Number.isFinite(value)))
      return { order, widths }
    }
  } catch {
    /* 存储不可用时，使用默认布局。 */
  }
  return { order: [], widths: {} }
}

export function useEditableColumnSettings(storageKey: string, options: readonly ColumnSettingOption[], defaultHidden: readonly string[] = []) {
  const visibility = useColumnSettings(storageKey, defaultHidden)
  const layoutKey = 'lktc.cols.' + storageKey + '.layout'
  const [layout, setLayout] = useState(() => readColumnLayout(layoutKey))
  const layoutRef = useRef(layout)

  function persistLayout(next: SavedColumnLayout) {
    layoutRef.current = next
    setLayout(next)
    try {
      localStorage.setItem(layoutKey, JSON.stringify(next))
    } catch {
      /* 当前会话仍保持列布局。 */
    }
  }

  const movable = useMemo(() => new Map(options.filter(option => !option.locked).map(option => [option.key, option])), [options])
  const orderedOptions = useMemo(() => {
    const ordered = [...new Set([...layout.order.filter(key => movable.has(key)), ...movable.keys()])]
    let index = 0
    return options.map(option => option.locked ? option : movable.get(ordered[index++])!)
  }, [layout.order, movable, options])
  const order = useMemo(() => orderedOptions.map(option => option.key), [orderedOptions])

  function reorder(next: string[]) {
    const current = layoutRef.current
    let cursor = 0
    // 保留暂时不可见的条件列，切回对应视图时恢复原顺序。
    const order = current.order.map(key => movable.has(key) ? next[cursor++] : key)
    persistLayout({ ...current, order: [...order, ...next.slice(cursor)] })
  }

  const tableLayout: TableColumnLayout = {
    order,
    widths: layout.widths,
    onWidthsChange: update => {
      const current = layoutRef.current
      const widths = typeof update === 'function' ? update(current.widths) : update
      persistLayout({ ...current, widths })
    },
  }

  const settings: ColumnSettingsProps = {
    ...visibility,
    options: orderedOptions,
    onReorder: reorder,
    hasCustomLayout: layout.order.length > 0 || Object.keys(layout.widths).length > 0,
    onReset: () => {
      visibility.onReset()
      persistLayout({ order: [], widths: {} })
    },
  }

  return { hiddenKeys: visibility.hiddenKeys, settings, tableLayout }
}

export function ColumnSettingsControl({ settings }: { settings: ColumnSettingsProps }) {
  const hiddenCount = settings.options.filter(option => !option.locked && settings.hiddenKeys.has(option.key)).length

  function renderField(option: ColumnSettingOption) {
    return (
      <label
        className={cn(
          'flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-muted',
          option.locked && 'cursor-not-allowed opacity-60',
        )}
      >
        <input
          type="checkbox"
          checked={option.locked || !settings.hiddenKeys.has(option.key)}
          disabled={option.locked}
          onChange={() => settings.onToggle(option.key)}
          className="size-3.5 shrink-0 accent-primary"
        />
        <span className="truncate text-foreground">{option.label}</span>
      </label>
    )
  }

  return (
    <Popover>
      <PopoverTrigger>
        <button
          type="button"
          aria-label="表格字段设置"
          className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground/72 shadow-2xs transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>字段设置</span>
          {hiddenCount > 0 && (
            <span className="tabular text-ink-tertiary">
              ({settings.options.length - hiddenCount}/{settings.options.length})
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className={cn('max-h-[65dvh] overflow-auto p-3', settings.onReorder ? 'w-64' : 'w-56')}>
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between border-b border-border pb-1.5">
            <strong className="font-semibold text-foreground">{settings.onReorder ? '显示与顺序' : '显示字段'}</strong>
            {settings.onReset && (hiddenCount > 0 || settings.hasCustomLayout) && (
              <button
                type="button"
                onClick={settings.onReset}
                className="cursor-pointer text-foreground/72 transition-colors hover:text-primary"
              >
                恢复默认
              </button>
            )}
          </div>
          {settings.onReorder ? (
            <SortableFields fields={settings.options} renderField={renderField} onReorder={settings.onReorder} />
          ) : (
            <ul className="space-y-1">
              {settings.options.map(option => <li key={option.key}>{renderField(option)}</li>)}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function PageHeading({
  title,
  badge,
  meta,
  actions,
  tabs,
  detail = false,
  className,
}: {
  title: ReactNode
  badge?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  tabs?: ReactNode
  detail?: boolean
  className?: string
}) {
  return (
    <header
      className={cn(
        'shrink-0 border-b border-border pt-4 sm:pt-5',
        tabs ? 'space-y-2 pb-0' : 'pb-3',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5 break-words">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="inline-flex min-w-0 items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {title}
            </h1>
            {badge}
            {!detail && meta && <span className="tabular text-xs text-ink-tertiary">{meta}</span>}
          </div>
          {detail && meta && <div className="tabular text-xs text-ink-tertiary">{meta}</div>}
        </div>
        {actions && <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">{actions}</div>}
      </div>
      {tabs}
    </header>
  )
}

export function DataTablePanel({
  title,
  summary,
  meta,
  actions,
  info,
  toolbar,
  columnSettings,
  children,
  fill = false,
}: {
  title: string
  summary?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  toolbar?: ReactNode
  info?: string
  columnSettings?: ColumnSettingsProps
  children: ReactNode
  fill?: boolean
}) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const [hint, setHint] = useState({ show: false, atEnd: false })

  useEffect(() => {
    const box = bodyRef.current
    if (!box) return
    const scroll = box.querySelector<HTMLElement>('.table-scroll')
    if (!scroll) return
    const check = () => {
      const overflow = scroll.scrollWidth - scroll.clientWidth > 2
      if (overflow) scroll.setAttribute('data-overflow', '1')
      else scroll.removeAttribute('data-overflow')
      const atEnd = overflow && scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 2
      setHint(previous => (previous.show === overflow && previous.atEnd === atEnd ? previous : { show: overflow, atEnd }))
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(scroll)
    if (scroll.firstElementChild) observer.observe(scroll.firstElementChild)
    scroll.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      observer.disconnect()
      scroll.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [children])

  return (
    <div
      data-collection=""
      className={cn(
        'min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs',
        toolbar && 'filterable-panel',
        fill && 'flex min-h-[300px] flex-1 flex-col',
      )}
    >
      <header
        className={cn(
          'flex min-h-11 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 bg-card px-4 py-2',
          toolbar ? 'pt-3.5' : 'border-b border-border',
        )}
      >
        <div className="flex items-center gap-1.5">
          <h2 className="panel-title-art">{title}</h2>
          {info && <InfoTip content={info} label={`${title}说明`} size="xsm" />}
        </div>
        {summary && <div className="min-w-0">{summary}</div>}
        {(meta || actions || columnSettings) && (
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
            {meta && <div className="tabular text-right text-xs text-ink-tertiary">{meta}</div>}
            {columnSettings && <ColumnSettingsControl settings={columnSettings} />}
            {actions}
          </div>
        )}
      </header>
      {toolbar && <section className="shrink-0 border-b border-border px-4 pt-2 pb-3.5">{toolbar}</section>}
      <div
        ref={bodyRef}
        className={cn(
          'relative [&_tr>:is(th,td):first-child]:ps-4 [&_tr>:is(th,td):last-child]:pe-4',
          fill && 'fill-body flex min-h-0 flex-1 flex-col',
        )}
      >
        {children}
        {hint.show && !hint.atEnd ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-card via-card/80 to-transparent"
          />
        ) : null}
      </div>
    </div>
  )
}

export const dataTableLink =
  'rounded-sm text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring'
