import {
  getCoreRowModel,
  useLegacyTable,
  type LegacyColumnDef,
  type LegacyHeader,
} from '@tanstack/react-table/legacy'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react'
import * as React from 'react'
import { Pagination } from '@/components/ui/pagination'
import { cn } from '@/lib/utils'

export type ColumnWidth =
  | { kind: 'pixel'; px: number }
  | { kind: 'proportional'; weight: number; minWidth?: number }
  | string
  | number

export function pixel(px: number): ColumnWidth {
  return { kind: 'pixel', px }
}

export function proportional(weight: number, opts?: { minWidth?: number }): ColumnWidth {
  return { kind: 'proportional', weight, minWidth: opts?.minWidth }
}

function columnStyle(width?: ColumnWidth): React.CSSProperties | undefined {
  if (!width) return undefined
  if (typeof width === 'number') return { width, minWidth: width }
  if (typeof width === 'string') return { width }
  if (width.kind === 'pixel') return { width: width.px, minWidth: width.px }
  return width.minWidth ? { minWidth: width.minWidth } : undefined
}

export interface TableColumn<T extends Record<string, unknown> = Record<string, unknown>> {
  key: string
  header: React.ReactNode
  align?: 'start' | 'center' | 'end'
  width?: ColumnWidth
  minResizeWidth?: number
  sortable?: boolean
  sortKey?: string
  className?: string
  renderCell?: (row: T) => React.ReactNode
}

export type TableSortDirection = 'ascending' | 'descending'
export type TableSortItem = { sortKey: string; direction: TableSortDirection }
export type TableSortState = TableSortItem[]

export interface SortPluginState {
  __kind: 'sort'
  sort: TableSortState
  allowUnsortedState: boolean
  onSortChange: (next: TableSortState) => void
}

export function useTableSortable({
  sort,
  allowUnsortedState = false,
  onSortChange,
}: {
  sort: TableSortState
  allowUnsortedState?: boolean
  onSortChange: (next: TableSortState) => void
}): SortPluginState {
  return React.useMemo(
    () => ({ __kind: 'sort', sort, allowUnsortedState, onSortChange }),
    [sort, allowUnsortedState, onSortChange],
  )
}

export interface PaginationPluginState {
  __kind: 'pagination'
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  align?: 'start' | 'center' | 'end'
}

export function useTablePagination(opts: {
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  align?: 'start' | 'center' | 'end'
}): PaginationPluginState {
  return React.useMemo(
    () => ({ __kind: 'pagination', ...opts }),
    [opts.page, opts.pageSize, opts.totalItems, opts.onPageChange, opts.align],
  )
}

export interface RowExpansionPluginState<T extends Record<string, unknown>> {
  __kind: 'expand'
  expandedKeys: Set<string>
  onToggle: (key: string) => void
  getRowKey: (row: T) => string
  getRowLabel?: (row: T) => string
  renderExpanded: (row: T) => React.ReactNode
  hasRowClickExpansion?: boolean
}

export function useTableRowExpansion<T extends Record<string, unknown>>(opts: {
  expandedKeys: Set<string>
  onToggle: (key: string) => void
  getRowKey: (row: T) => string
  getRowLabel?: (row: T) => string
  renderExpanded: (row: T) => React.ReactNode
  hasRowClickExpansion?: boolean
}): RowExpansionPluginState<T> {
  return React.useMemo(
    () => ({ __kind: 'expand', ...opts }),
    [opts.expandedKeys, opts.onToggle, opts.getRowKey, opts.getRowLabel, opts.renderExpanded, opts.hasRowClickExpansion],
  )
}

export interface StickyColumnsPluginState {
  __kind: 'sticky'
  startKeys: string[]
}

export function useTableStickyColumns<T extends Record<string, unknown> = Record<string, unknown>>(opts: {
  startKeys: string[]
}): StickyColumnsPluginState {
  void (null as T | null)
  return React.useMemo(() => ({ __kind: 'sticky', startKeys: opts.startKeys }), [opts.startKeys])
}

export interface VirtualizationConfig {
  rowHeight: number
  initialViewportHeight?: number
}

export function useTableRowsVirtualization(config: VirtualizationConfig): VirtualizationConfig {
  return React.useMemo(
    () => ({ rowHeight: config.rowHeight, initialViewportHeight: config.initialViewportHeight }),
    [config.rowHeight, config.initialViewportHeight],
  )
}

export interface BodyRowTransformInput {
  htmlProps: React.HTMLAttributes<HTMLTableRowElement>
  children?: React.ReactNode
}

export interface ScrollWrapperTransformInput {
  htmlProps: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>
  afterTable?: React.ReactNode
}

export interface TablePlugin<T extends Record<string, unknown> = Record<string, unknown>> {
  rowModel?: 'flat' | 'tree'
  transformColumns?: (columns: TableColumn<T>[]) => TableColumn<T>[]
  transformBodyRow?: (props: BodyRowTransformInput, row: T) => BodyRowTransformInput
  transformScrollWrapper?: (wrapper: ScrollWrapperTransformInput) => ScrollWrapperTransformInput
}

export interface TableColumnLayout {
  order: string[]
  widths: Record<string, number>
  onWidthsChange: (update: Record<string, number> | ((previous: Record<string, number>) => Record<string, number>)) => void
}

export interface TableProps<T extends Record<string, unknown> = Record<string, unknown>> {
  data: T[]
  columns: TableColumn<T>[]
  idKey?: keyof T | string | ((row: T) => string)
  'aria-label'?: string
  density?: 'compact' | 'balanced' | 'comfortable'
  dividers?: 'none' | 'rows' | 'grid'
  hasHover?: boolean
  verticalAlign?: 'top' | 'middle'
  emptyState?: React.ReactNode
  textOverflow?: 'truncate' | 'wrap'
  virtualization?: VirtualizationConfig
  columnLayout?: TableColumnLayout
  afterTable?: React.ReactNode
  scrollWrapper?: unknown
  plugins?: Record<string, unknown>
  className?: string
  style?: React.CSSProperties
}

function isSortPlugin(p: unknown): p is SortPluginState {
  return Boolean(p && typeof p === 'object' && (p as { __kind?: string }).__kind === 'sort')
}
function isPaginationPlugin(p: unknown): p is PaginationPluginState {
  return Boolean(p && typeof p === 'object' && (p as { __kind?: string }).__kind === 'pagination')
}
function isExpandPlugin<T extends Record<string, unknown>>(p: unknown): p is RowExpansionPluginState<T> {
  return Boolean(p && typeof p === 'object' && (p as { __kind?: string }).__kind === 'expand')
}
function isStickyPlugin(p: unknown): p is StickyColumnsPluginState {
  return Boolean(p && typeof p === 'object' && (p as { __kind?: string }).__kind === 'sticky')
}
function isCustomPlugin<T extends Record<string, unknown>>(p: unknown): p is TablePlugin<T> {
  return Boolean(
    p &&
      typeof p === 'object' &&
      !('__kind' in p) &&
      ('transformColumns' in p || 'transformBodyRow' in p || 'transformScrollWrapper' in p),
  )
}

const DEFAULT_COLUMN_MIN = 64
const COLUMN_MAX = 720

function defaultColumnSize(width?: ColumnWidth) {
  if (typeof width === 'number') return width
  if (typeof width === 'string') {
    const pixels = width.endsWith('px') ? Number.parseFloat(width) : Number.NaN
    return Number.isFinite(pixels) ? pixels : 144
  }
  if (width?.kind === 'pixel') return width.px
  return width?.minWidth ?? 144
}

function clampColumnWidth(width: number, min: number) {
  return Math.min(COLUMN_MAX, Math.max(min, Math.round(width)))
}

function ColumnResizeHandle<T extends Record<string, unknown>>({ header, label, columnId, delta, onResize, onReset }: {
  header: LegacyHeader<T>
  label: string
  columnId: string
  delta?: number | null
  onResize: (width: number) => void
  onReset: () => void
}) {
  const width = header.getSize()
  const minimum = header.column.columnDef.minSize ?? DEFAULT_COLUMN_MIN
  const maximum = header.column.columnDef.maxSize ?? COLUMN_MAX
  const resize = header.getResizeHandler()

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={'调整「' + label + '」列宽'}
      aria-controls={columnId}
      aria-orientation="vertical"
      aria-valuemin={minimum}
      aria-valuemax={maximum}
      aria-valuenow={width}
      aria-valuetext={width + ' 像素'}
      title="拖动调整列宽，双击恢复"
      onMouseDown={event => {
        if (event.button !== 0) return
        event.preventDefault()
        resize(event)
      }}
      onTouchStart={resize}
      onDoubleClick={onReset}
      onKeyDown={event => {
        const step = event.shiftKey ? 32 : 8
        const sizes: Record<string, number> = { ArrowLeft: width - step, ArrowRight: width + step, Home: minimum, End: maximum }
        const next = sizes[event.key]
        if (next === undefined) return
        event.preventDefault()
        onResize(next)
      }}
      className="group/resize absolute inset-y-0 end-0 z-10 flex w-3 touch-none cursor-col-resize items-center justify-end focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden
        style={delta == null ? undefined : { transform: `translateX(${clampColumnWidth(width + delta, minimum) - width}px)` }}
        className={cn('pointer-events-none h-4 w-px bg-border transition-colors group-hover/resize:bg-primary group-focus-visible/resize:bg-primary',
          delta != null && 'h-full w-0.5 bg-primary')}
      />
    </div>
  )
}

export function Table<T extends Record<string, unknown>>({
  data,
  columns: rawColumns,
  idKey = 'id',
  'aria-label': ariaLabel,
  density = 'balanced',
  dividers = 'rows',
  hasHover = true,
  verticalAlign = 'middle',
  emptyState,
  textOverflow = 'truncate',
  virtualization,
  columnLayout,
  afterTable,
  plugins = {},
  className,
  style,
}: TableProps<T>) {
  const pluginValues = Object.values(plugins)
  const sortPlugin = pluginValues.find(isSortPlugin)
  const paginationPlugin = pluginValues.find(isPaginationPlugin)
  const expandPlugin = pluginValues.find(isExpandPlugin<T>)
  const stickyPlugin = pluginValues.find(isStickyPlugin)
  const customPlugins = pluginValues.filter(isCustomPlugin<T>)

  const columns = React.useMemo(() => {
    let next = rawColumns
    for (const p of customPlugins) {
      if (p.transformColumns) next = p.transformColumns(next)
    }
    return next
  }, [rawColumns, customPlugins])

  const displayData = React.useMemo(() => {
    if (!paginationPlugin) return data
    const { page, pageSize } = paginationPlugin
    if (data.length > pageSize) {
      const start = Math.max(0, (page - 1) * pageSize)
      return data.slice(start, start + pageSize)
    }
    return data
  }, [data, paginationPlugin])

  const scrollRef = React.useRef<HTMLDivElement>(null)
  const tableId = React.useId()
  const [availableWidth, setAvailableWidth] = React.useState(0)
  const resizable = Boolean(columnLayout && !expandPlugin)

  React.useLayoutEffect(() => {
    const scroll = scrollRef.current
    if (!resizable || !scroll) return
    const measure = () => setAvailableWidth(scroll.clientWidth)
    const observer = new ResizeObserver(measure)
    observer.observe(scroll)
    measure()
    return () => observer.disconnect()
  }, [resizable])

  const savedWidths = columnLayout?.widths
  const sizes = React.useMemo(() => {
    if (!resizable) return undefined
    const basis = columns.map(col => {
      const min = col.minResizeWidth ?? DEFAULT_COLUMN_MIN
      const weight = savedWidths?.[col.key] == null && typeof col.width === 'object' && col.width.kind === 'proportional'
        ? col.width.weight : 0
      return { key: col.key, min, weight, width: clampColumnWidth(savedWidths?.[col.key] ?? defaultColumnSize(col.width), min) }
    })
    const remaining = Math.max(0, availableWidth - basis.reduce((sum, col) => sum + col.width, 0))
    const totalWeight = basis.reduce((sum, col) => sum + col.weight, 0)
    return new Map(basis.map(col => [col.key, {
      minSize: col.min,
      maxSize: COLUMN_MAX,
      size: clampColumnWidth(col.width + (totalWeight ? remaining * col.weight / totalWeight : 0), col.min),
    }]))
  }, [availableWidth, columns, resizable, savedWidths])

  const tanstackColumns = React.useMemo<LegacyColumnDef<T>[]>(
    () =>
      columns.map(col => ({
        id: col.key,
        ...sizes?.get(col.key),
        accessorFn: row => row[col.key],
        header: () => col.header,
        cell: ctx => {
          const item = ctx.row.original
          if (col.renderCell) return col.renderCell(item)
          const val = item[col.key]
          return val === undefined || val === null ? '—' : String(val)
        },
      })),
    [columns, sizes],
  )

  const table = useLegacyTable({
    data: displayData,
    columns: tanstackColumns,
    getRowId: (row, index) => {
      if (typeof idKey === 'function') return idKey(row)
      const val = row[idKey as keyof T]
      return val !== undefined && val !== null ? String(val) : String(index)
    },
    getCoreRowModel: getCoreRowModel(),
    ...(columnLayout && {
      state: { columnOrder: columnLayout.order, columnSizing: columnLayout.widths },
      enableColumnResizing: resizable,
      columnResizeMode: 'onEnd',
      onColumnSizingChange: update => columnLayout.onWidthsChange(previous => {
        const next = typeof update === 'function' ? update(previous) : update
        return Object.fromEntries(Object.entries(next).flatMap(([key, value]) => {
          const size = sizes?.get(key)
          if (!size) return [[key, value]]
          const width = clampColumnWidth(value, size.minSize)
          return previous[key] === undefined && width === size.size ? [] : [[key, width]]
        }))
      }),
    }),
  })

  const columnsByKey = new Map(columns.map(col => [col.key, col]))
  const shownColumns = columnLayout ? table.getVisibleLeafColumns().map(col => columnsByKey.get(col.id)!) : columns
  const headers = new Map(resizable ? table.getLeafHeaders().map(header => [header.column.id, header]) : [])
  const resizeDelta = resizable ? table.getState().columnResizing.deltaOffset : null
  const rows = table.getRowModel().rows

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => virtualization?.rowHeight ?? 44,
    overscan: 8,
    enabled: Boolean(virtualization) && !expandPlugin,
  })

  let wrapperConfig: ScrollWrapperTransformInput = {
    htmlProps: {
      className: 'relative w-full overflow-x-auto',
    },
    afterTable,
  }
  for (const p of customPlugins) {
    if (p.transformScrollWrapper) {
      wrapperConfig = p.transformScrollWrapper(wrapperConfig)
    }
  }

  const cellPad =
    density === 'compact' ? 'px-2.5 py-2' : density === 'comfortable' ? 'px-4 py-3.5' : 'px-3.5 py-2.5'
  const headerPad = density === 'compact' ? 'px-2.5 py-2' : 'px-3.5 py-2.5'

  const activeSort = sortPlugin?.sort[0]

  const handleSort = (col: TableColumn<T>) => {
    if (!sortPlugin || !col.sortable) return
    const key = col.sortKey ?? col.key
    const isSame = activeSort?.sortKey === key
    const nextDir: TableSortDirection = isSame
      ? activeSort.direction === 'descending'
        ? 'ascending'
        : 'descending'
      : 'descending'
    sortPlugin.onSortChange([{ sortKey: key, direction: nextDir }])
  }

  const stickyKeys = new Set(stickyPlugin?.startKeys ?? [])

  const renderRowCells = (row: (typeof rows)[number], virtualIndex?: number) => {
    const item = row.original
    const cells = row.getVisibleCells().map(cell => {
      const col = columnsByKey.get(cell.column.id)
      const alignCls =
        col?.align === 'end' ? 'text-right' : col?.align === 'center' ? 'text-center' : 'text-left'
      const isSticky = col && stickyKeys.has(col.key)
      const rendered = col?.renderCell
        ? col.renderCell(item)
        : (() => {
            const v = item[col?.key ?? '']
            return v === undefined || v === null ? '—' : String(v)
          })()
      return (
        <td
          key={col?.key ?? cell.id}
          style={resizable ? undefined : columnStyle(col?.width)}
          className={cn(
            cellPad,
            verticalAlign === 'top' ? 'align-top' : 'align-middle',
            'text-sm text-foreground',
            alignCls,
            textOverflow === 'truncate' && 'max-w-0 truncate',
            isSticky && 'sticky left-0 z-1 bg-inherit',
            dividers === 'grid' && 'border-r border-border/60 last:border-r-0',
            col?.className,
          )}
        >
          {rendered}
        </td>
      )
    })

    if (expandPlugin) {
      const rowKey = expandPlugin.getRowKey(item)
      const expanded = expandPlugin.expandedKeys.has(rowKey)
      cells.unshift(
        <td key="__expand" className={cn(cellPad, 'w-8 text-center align-middle')}>
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expandPlugin.getRowLabel ? `展开${expandPlugin.getRowLabel(item)}` : '展开详情'}
            onClick={e => {
              e.stopPropagation()
              expandPlugin.onToggle(rowKey)
            }}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-ink-tertiary hover:bg-surface-hover hover:text-foreground"
          >
            <ChevronRight size={14} className={cn('transition-transform duration-150', expanded && 'rotate-90 text-primary')} />
          </button>
        </td>,
      )
    }

    let rowProps: BodyRowTransformInput = {
      htmlProps: {
        className: cn(
          'transition-colors',
          dividers !== 'none' && 'border-b border-border/75 last:border-b-0',
          hasHover && 'hover:bg-surface-hover',
          expandPlugin?.hasRowClickExpansion && 'cursor-pointer',
        ),
        onClick: expandPlugin?.hasRowClickExpansion
          ? event => {
              if (event.target instanceof Element && event.target.closest('a, button, input, label')) return
              expandPlugin.onToggle(expandPlugin.getRowKey(item))
            }
          : undefined,
      },
      children: cells,
    }

    for (const p of customPlugins) {
      if (p.transformBodyRow) {
        rowProps = p.transformBodyRow(rowProps, item)
      }
    }

    const rowKey = expandPlugin ? expandPlugin.getRowKey(item) : row.id
    const isExpanded = expandPlugin ? expandPlugin.expandedKeys.has(rowKey) : false

    return (
      <React.Fragment key={row.id}>
        <tr
          {...rowProps.htmlProps}
          {...(resizable && virtualIndex !== undefined && {
            'data-index': virtualIndex,
            ref: virtualizer.measureElement,
          })}
        >
          {rowProps.children}
        </tr>
        {expandPlugin && isExpanded && (
          <tr className="border-b border-border bg-surface-subtle/60">
            <td colSpan={columns.length + 1} className="p-0">
              {expandPlugin.renderExpanded(item)}
            </td>
          </tr>
        )}
      </React.Fragment>
    )
  }

  const virtualItems = virtualization && !expandPlugin ? virtualizer.getVirtualItems() : null
  const padTop = virtualItems && virtualItems.length > 0 ? virtualItems[0].start : 0
  const padBottom =
    virtualItems && virtualItems.length > 0
      ? virtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end
      : 0

  const totalPages = paginationPlugin
    ? Math.max(1, Math.ceil(paginationPlugin.totalItems / Math.max(1, paginationPlugin.pageSize)))
    : 1

  return (
    <div data-slot="data-table" className="min-w-0">
      <div
        ref={scrollRef}
        {...wrapperConfig.htmlProps}
        {...(resizable && { tabIndex: 0, role: 'region', 'aria-label': ariaLabel })}
        className={cn(
          'relative w-full min-w-0 overflow-x-auto',
          resizable && 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
          wrapperConfig.htmlProps.className,
        )}
      >
        <table
          aria-label={ariaLabel}
          style={resizable ? { ...style, width: table.getTotalSize() } : style}
          className={cn('w-full border-collapse text-left text-sm', resizable && 'table-fixed', className)}
        >
          {resizable && <colgroup>
            {table.getVisibleLeafColumns().map(col => <col key={col.id} style={{ width: col.getSize() }} />)}
          </colgroup>}
          <thead>
            <tr className="border-b border-border bg-surface-subtle">
              {expandPlugin && <th className={cn(headerPad, 'w-8')} aria-label="展开" />}
              {shownColumns.map(col => {
                const header = headers.get(col.key)
                const resizing = header?.column.getIsResizing()
                const columnId = tableId + '-' + col.key
                const sortKey = col.sortKey ?? col.key
                const isSorted = Boolean(col.sortable && activeSort?.sortKey === sortKey)
                const sortDir = isSorted ? activeSort?.direction : undefined
                const alignCls =
                  col.align === 'end'
                    ? 'text-right justify-end'
                    : col.align === 'center'
                      ? 'text-center justify-center'
                      : 'text-left justify-start'
                const isSticky = stickyKeys.has(col.key)

                return (
                  <th
                    key={col.key}
                    id={resizable ? columnId : undefined}
                    scope="col"
                    aria-sort={sortDir ?? (col.sortable ? 'none' : undefined)}
                    style={resizable ? undefined : columnStyle(col.width)}
                    className={cn(
                      headerPad,
                      'text-xs font-medium whitespace-nowrap text-ink-secondary select-none',
                      header && 'relative pe-4',
                      resizing && 'z-10!',
                      col.align === 'end' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left',
                      isSticky && 'sticky left-0 z-3 bg-surface-subtle',
                      dividers === 'grid' && 'border-r border-border/60 last:border-r-0',
                    )}
                  >
                    {col.sortable && sortPlugin ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={cn(
                          'inline-flex w-full cursor-pointer items-center gap-1 font-medium transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring',
                          alignCls,
                          isSorted && 'font-semibold text-primary',
                        )}
                      >
                        <span className={resizable ? 'min-w-0 truncate' : undefined}>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'ascending' ? (
                            <ArrowUp size={13} className="shrink-0 text-primary" />
                          ) : (
                            <ArrowDown size={13} className="shrink-0 text-primary" />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="shrink-0 text-ink-tertiary/70" />
                        )}
                      </button>
                    ) : header ? (
                      <span className="block truncate" title={typeof col.header === 'string' ? col.header : undefined}>{col.header}</span>
                    ) : col.header}
                    {header && <ColumnResizeHandle
                      header={header}
                      columnId={columnId}
                      label={typeof col.header === 'string' ? col.header : col.key}
                      delta={resizing ? resizeDelta : undefined}
                      onResize={width => table.setColumnSizing(previous => ({
                        ...previous,
                        [col.key]: clampColumnWidth(width, col.minResizeWidth ?? DEFAULT_COLUMN_MIN),
                      }))}
                      onReset={() => table.setColumnSizing(previous => {
                        const next = { ...previous }
                        delete next[col.key]
                        return next
                      })}
                    />}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && emptyState ? (
              <tr>
                <td colSpan={columns.length + (expandPlugin ? 1 : 0)} className="p-0">
                  {emptyState}
                </td>
              </tr>
            ) : virtualItems ? (
              <>
                {padTop > 0 && (
                  <tr aria-hidden>
                    <td colSpan={columns.length + (expandPlugin ? 1 : 0)} style={{ height: padTop }} />
                  </tr>
                )}
                {virtualItems.map(vRow => renderRowCells(rows[vRow.index], vRow.index))}
                {padBottom > 0 && (
                  <tr aria-hidden>
                    <td colSpan={columns.length + (expandPlugin ? 1 : 0)} style={{ height: padBottom }} />
                  </tr>
                )}
              </>
            ) : (
              rows.map(row => renderRowCells(row))
            )}
          </tbody>
        </table>
        {wrapperConfig.afterTable}
      </div>

      {paginationPlugin && totalPages > 1 && (
        <div
          className={cn(
            'mt-3 flex items-center',
            paginationPlugin.align === 'end'
              ? 'justify-end'
              : paginationPlugin.align === 'center'
                ? 'justify-center'
                : 'justify-start',
          )}
        >
          <Pagination
            page={paginationPlugin.page}
            totalPages={totalPages}
            onChange={paginationPlugin.onPageChange}
          />
        </div>
      )}
    </div>
  )
}
