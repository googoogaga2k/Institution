import { X } from 'lucide-react'
import * as React from 'react'
import { cn } from '@/lib/utils'

export interface TextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'size'> {
  label?: string
  isLabelHidden?: boolean
  startIcon?: React.ReactNode
  endContent?: React.ReactNode
  hasClear?: boolean
  size?: 'sm' | 'md' | 'lg'
  width?: string | number
  isDisabled?: boolean
  htmlName?: string
  hasSpellCheck?: boolean
  controlClassName?: string
  status?: { type: 'error'; message: string }
  onChange?: (value: string) => void
  onValueChange?: (value: string) => void
  onEnter?: () => void
}

export function TextInput({
  id,
  label,
  isLabelHidden = false,
  startIcon,
  endContent,
  hasClear = false,
  size = 'md',
  width,
  value,
  isDisabled,
  htmlName,
  hasSpellCheck,
  controlClassName,
  status,
  onChange,
  onValueChange,
  onEnter,
  onCompositionStart,
  onCompositionEnd,
  onKeyDown,
  className,
  disabled,
  name,
  spellCheck,
  ...props
}: TextInputProps) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const composing = React.useRef(false)
  const [draft, setDraft] = React.useState<string | null>(null)
  const controlled = value !== undefined ? String(value) : undefined
  const displayValue = draft ?? controlled ?? ''
  const blocked = Boolean(disabled || isDisabled)

  const heightCls = size === 'sm' ? 'h-8 text-xs' : size === 'lg' ? 'h-10 text-sm' : 'h-9 text-sm'

  const emit = (next: string) => {
    onChange?.(next)
    onValueChange?.(next)
  }

  return (
    <div style={width !== undefined ? { width } : undefined} className="min-w-0">
      {label && (
        <label
          htmlFor={inputId}
          className={isLabelHidden ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-ink-secondary'}
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          'relative flex items-center rounded-lg border bg-card shadow-2xs transition-[border-color,box-shadow] focus-within:ring-2',
          status?.type === 'error'
            ? 'border-destructive focus-within:border-destructive focus-within:ring-destructive/20'
            : 'border-input focus-within:border-ring focus-within:ring-ring/25',
          blocked && 'cursor-not-allowed opacity-55',
          heightCls,
          controlClassName,
          className,
        )}
      >
        {startIcon && (
          <span className="pointer-events-none pl-2.5 text-ink-tertiary [&_svg]:size-4" aria-hidden>
            {startIcon}
          </span>
        )}
        <input
          id={inputId}
          name={htmlName ?? name}
          spellCheck={hasSpellCheck ?? spellCheck}
          disabled={blocked}
          aria-invalid={status?.type === 'error' || undefined}
          value={displayValue}
          onCompositionStart={e => {
            composing.current = true
            setDraft(e.currentTarget.value)
            onCompositionStart?.(e)
          }}
          onCompositionEnd={e => {
            composing.current = false
            const next = e.currentTarget.value
            setDraft(null)
            emit(next)
            onCompositionEnd?.(e)
          }}
          onChange={e => {
            const next = e.currentTarget.value
            if (composing.current) {
              setDraft(next)
              return
            }
            setDraft(null)
            emit(next)
          }}
          onKeyDown={e => {
            onKeyDown?.(e)
            if (e.key === 'Enter' && !composing.current && !e.nativeEvent.isComposing) {
              onEnter?.()
            }
          }}
          className={cn(
            'h-full w-full min-w-0 bg-transparent px-3 text-foreground outline-none placeholder:text-ink-tertiary',
            startIcon && 'pl-2',
            (hasClear || endContent) && 'pr-2',
          )}
          {...props}
        />
        {hasClear && displayValue.length > 0 && !blocked && (
          <button
            type="button"
            aria-label="清除输入"
            onClick={() => {
              setDraft(null)
              emit('')
            }}
            className="mr-1.5 inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-ink-tertiary hover:bg-surface-hover hover:text-foreground"
          >
            <X size={13} />
          </button>
        )}
        {endContent && <span className="pr-2.5 text-xs text-ink-tertiary">{endContent}</span>}
      </div>
      {status?.message && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {status.message}
        </p>
      )}
    </div>
  )
}

export const Input = TextInput

export interface TextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  label?: string
  isLabelHidden?: boolean
  isRequired?: boolean
  width?: string | number
  onChange?: (value: string) => void
}

export function TextArea({
  id,
  label,
  isLabelHidden = false,
  isRequired,
  width,
  className,
  onChange,
  required,
  rows = 3,
  ...props
}: TextAreaProps) {
  const autoId = React.useId()
  const areaId = id ?? autoId
  return (
    <div style={width !== undefined ? { width } : undefined} className="min-w-0">
      {label && (
        <label
          htmlFor={areaId}
          className={isLabelHidden ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-foreground'}
        >
          {label}
          {(isRequired || required) && <span className="ml-0.5 text-destructive">*</span>}
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        required={isRequired || required}
        onChange={e => onChange?.(e.currentTarget.value)}
        className={cn(
          'w-full min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] outline-none placeholder:text-ink-tertiary focus:border-ring focus:ring-2 focus:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-55',
          className,
        )}
        {...props}
      />
    </div>
  )
}

export interface NumberInputProps {
  id?: string
  label?: string
  isLabelHidden?: boolean
  value?: number | null
  onChange?: (value: number | null) => void
  min?: number
  max?: number
  step?: number
  isIntegerOnly?: boolean
  isRequired?: boolean
  disabled?: boolean
  placeholder?: string
  width?: string | number
  className?: string
}

export function NumberInput({
  id,
  label,
  isLabelHidden = false,
  value,
  onChange,
  min,
  max,
  step = 1,
  isIntegerOnly = false,
  isRequired = false,
  disabled = false,
  placeholder,
  width,
  className,
}: NumberInputProps) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  return (
    <div style={width !== undefined ? { width } : undefined} className="min-w-0">
      {label && (
        <label
          htmlFor={inputId}
          className={isLabelHidden ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-foreground'}
        >
          {label}
          {isRequired && <span className="ml-0.5 text-destructive">*</span>}
        </label>
      )}
      <input
        id={inputId}
        type="number"
        min={min}
        max={max}
        step={isIntegerOnly ? 1 : step}
        required={isRequired}
        disabled={disabled}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={e => {
          const raw = e.currentTarget.value.trim()
          if (!raw) {
            onChange?.(null)
            return
          }
          const parsed = isIntegerOnly ? Number.parseInt(raw, 10) : Number(raw)
          if (Number.isFinite(parsed)) onChange?.(parsed)
        }}
        className={cn(
          'tabular h-9 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm text-foreground shadow-2xs transition-[border-color,box-shadow] outline-none placeholder:text-ink-tertiary focus:border-ring focus:ring-2 focus:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-55',
          className,
        )}
      />
    </div>
  )
}
