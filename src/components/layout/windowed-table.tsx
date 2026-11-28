import { useMemo, type ReactNode } from 'react'
import { Table, useTableRowsVirtualization, type TablePlugin, type TableProps } from '@/components/ui/data-table'
import { cn } from '@/lib/utils'

type WindowedTableProps<T extends Record<string, unknown>> = Omit<TableProps<T>, 'scrollWrapper' | 'virtualization'> & {
  scrollId?: string
  rowHeight?: number
  afterTable?: ReactNode
}

export function WindowedTable<T extends Record<string, unknown>>({
  columns,
  plugins,
  scrollId,
  rowHeight = 44,
  afterTable,
  ...props
}: WindowedTableProps<T>) {
  const virtualization = useTableRowsVirtualization({ rowHeight, initialViewportHeight: 440 })
  const windowing = useMemo<TablePlugin<T>>(() => {
    return {
      rowModel: 'flat',
      transformScrollWrapper: wrapper => ({
        ...wrapper,
        htmlProps: {
          ...wrapper.htmlProps,
          ...(scrollId ? { 'data-scroll-restoration-id': scrollId } : {}),
          className: cn('table-scroll max-h-[62dvh]', wrapper.htmlProps.className),
        },
        afterTable: afterTable ?? wrapper.afterTable,
      }),
    }
  }, [columns, scrollId, afterTable])

  return (
    <Table
      {...props}
      columns={columns}
      textOverflow="truncate"
      virtualization={virtualization}
      plugins={{ ...plugins, windowing }}
    />
  )
}
