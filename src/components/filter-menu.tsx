import { Selector, type SelectorProps } from '@/components/ui/select'

export type FilterOption = { value: string; label: string; hint?: string }

/**
 * 筛选下拉：单选，点一下就写回页面的 URL 回调。
 * 默认档不占选中值，清除后回到 defaultValue。
 */
export function FilterMenu({
  label,
  value,
  options,
  onChange,
  defaultValue = '',
  width = 264,
  compactValue = false,
  variant = 'secondary',
}: {
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
  defaultValue?: string
  align?: 'start' | 'end'
  width?: number
  variant?: SelectorProps['variant']
  compactValue?: boolean
}) {
  const active = value !== defaultValue
  const current = options.find(item => item.value === value)
  const fallback = options.find(item => item.value === defaultValue)
  const selectedLabel = label + ' ' + (current?.label ?? value)
  return (
    <Selector
      label={label}
      isLabelHidden
      size="sm"
      variant={variant}
      width={width}
      placeholder={fallback ? `${label} ${fallback.label}` : label}
      hasClear
      hasSearch={options.length > 8}
      searchPlaceholder={`搜索${label}`}
      emptySearchText="没有匹配项"
      options={options
        .filter(item => item.value !== '' && item.value !== defaultValue)
        .map(item => ({ value: item.value, label: item.label, description: item.hint }))}
      value={active ? value : null}
      onChange={next => onChange(next && next !== defaultValue ? next : defaultValue)}
      renderValue={() =>
        compactValue ? (
          <span className="block min-w-0 truncate" title={selectedLabel}>
            {selectedLabel}
          </span>
        ) : (
          selectedLabel
        )
      }
      controlClassName={active ? 'border-primary/40 bg-primary/5 text-primary' : undefined}
    />
  )
}
