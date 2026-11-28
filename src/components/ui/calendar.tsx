import { format, isValid, parseISO } from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import * as React from 'react'
import { DayPicker } from 'react-day-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export type { DayButtonProps as CalendarDayButtonProps } from 'react-day-picker'

export type ISODateString = string

export function Calendar({
  className,
  classNames,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={zhCN}
      showOutsideDays
      className={cn('p-2', className)}
      classNames={{
        months: 'flex flex-col gap-3',
        month: 'space-y-2',
        month_caption: 'relative flex h-8 items-center justify-center',
        caption_label: 'text-xs font-semibold text-foreground',
        nav: 'flex items-center gap-1',
        button_previous:
          'absolute left-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-ink-secondary hover:bg-surface-hover hover:text-foreground',
        button_next:
          'absolute right-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-ink-secondary hover:bg-surface-hover hover:text-foreground',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-8 text-center text-[11px] font-medium text-ink-tertiary',
        week: 'mt-1 flex w-full',
        day: 'relative size-8 p-0 text-center text-xs',
        day_button:
          'tabular inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-xs font-normal text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring aria-selected:bg-primary aria-selected:font-semibold aria-selected:text-primary-foreground',
        today: 'font-semibold text-primary',
        outside: 'text-ink-tertiary/50',
        disabled: 'pointer-events-none opacity-35',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? <ChevronLeft size={14} /> : <ChevronRight size={14} />,
        ...components,
      }}
      {...props}
    />
  )
}

export function DateInput({
  id,
  label,
  value,
  onChange,
  onEntryErrorChange,
  isRequired,
  width,
  placeholder = 'YYYY-MM-DD',
  className,
}: {
  id?: string
  label?: string
  value?: ISODateString
  onChange?: (value: ISODateString | undefined) => void
  entryErrorBehavior?: string
  onEntryErrorChange?: (error: string | null) => void
  isRequired?: boolean
  width?: string | number
  placeholder?: string
  className?: string
}) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const [open, setOpen] = React.useState(false)
  const parsed = value ? parseISO(value) : undefined
  const selected = parsed && isValid(parsed) ? parsed : undefined

  const handleManual = (raw: string) => {
    const trimmed = raw.trim()
    if (!trimmed) {
      onChange?.(undefined)
      onEntryErrorChange?.(null)
      return
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const next = parseISO(trimmed)
      if (isValid(next)) {
        onChange?.(trimmed)
        onEntryErrorChange?.(null)
        return
      }
    }
    onChange?.(trimmed)
    onEntryErrorChange?.('请输入有效的 YYYY-MM-DD 日期')
  }

  return (
    <div style={width !== undefined ? { width } : undefined} className="min-w-0">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-medium text-foreground">
          {label}
          {isRequired && <span className="ml-0.5 text-destructive">*</span>}
        </label>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <div
          className={cn(
            'flex h-9 items-center rounded-lg border border-input bg-card shadow-2xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
            className,
          )}
        >
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            required={isRequired}
            placeholder={placeholder}
            value={value ?? ''}
            onChange={e => handleManual(e.currentTarget.value)}
            className="tabular h-full w-full min-w-0 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-ink-tertiary"
          />
          <PopoverTrigger>
            <button
              type="button"
              aria-label={`选择${label ?? '日期'}`}
              className="mr-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-ink-tertiary transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              <CalendarIcon size={14} />
            </button>
          </PopoverTrigger>
        </div>
        <PopoverContent align="end" className="w-auto p-1">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={day => {
              if (!day) return
              onChange?.(format(day, 'yyyy-MM-dd'))
              onEntryErrorChange?.(null)
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
