import { Check } from 'lucide-react'
import { Checkbox as RadixCheckbox, Switch as RadixSwitch, Toggle as RadixToggle } from 'radix-ui'
import * as React from 'react'
import { cn } from '@/lib/utils'

export function Checkbox({
  checked,
  isChecked,
  onCheckedChange,
  onChange,
  disabled,
  isDisabled,
  label,
  id,
  className,
}: {
  checked?: boolean
  isChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  onChange?: (checked: boolean) => void
  disabled?: boolean
  isDisabled?: boolean
  label?: React.ReactNode
  id?: string
  className?: string
}) {
  const autoId = React.useId()
  const boxId = id ?? autoId
  const state = checked ?? isChecked ?? false
  const blocked = Boolean(disabled || isDisabled)
  const handle = (val: boolean | 'indeterminate') => {
    const next = val === true
    onCheckedChange?.(next)
    onChange?.(next)
  }

  const box = (
    <RadixCheckbox.Root
      id={boxId}
      checked={state}
      disabled={blocked}
      onCheckedChange={handle}
      className={cn(
        'inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border border-input bg-card text-primary-foreground shadow-2xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary',
        !label && className,
      )}
    >
      <RadixCheckbox.Indicator className="flex items-center justify-center">
        <Check size={12} strokeWidth={2.5} />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  )

  if (!label) return box
  return (
    <label
      htmlFor={boxId}
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-sm text-foreground select-none',
        blocked && 'cursor-not-allowed opacity-55',
        className,
      )}
    >
      {box}
      <span>{label}</span>
    </label>
  )
}

export const CheckboxInput = Checkbox

export function Switch({
  checked,
  isSelected,
  onCheckedChange,
  onChange,
  disabled,
  isDisabled,
  label,
  size = 'md',
  isLabelHidden = false,
  id,
  className,
}: {
  checked?: boolean
  isSelected?: boolean
  onCheckedChange?: (checked: boolean) => void
  onChange?: (checked: boolean) => void
  disabled?: boolean
  isDisabled?: boolean
  label?: React.ReactNode
  size?: 'sm' | 'md'
  isLabelHidden?: boolean
  id?: string
  className?: string
}) {
  const autoId = React.useId()
  const switchId = id ?? autoId
  const state = checked ?? isSelected ?? false
  const blocked = Boolean(disabled || isDisabled)
  const handle = (next: boolean) => {
    onCheckedChange?.(next)
    onChange?.(next)
  }

  const control = (
    <RadixSwitch.Root
      id={switchId}
      checked={state}
      disabled={blocked}
      onCheckedChange={handle}
      className={cn(
        'peer inline-flex shrink-0 cursor-pointer items-center rounded-full border border-transparent bg-input/90 p-0.5 shadow-2xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary',
        size === 'sm' ? 'h-4 w-7' : 'h-5 w-9',
        !label && className,
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          'pointer-events-none block rounded-full bg-card shadow-xs transition-transform duration-150 data-[state=unchecked]:translate-x-0',
          size === 'sm' ? 'size-3 data-[state=checked]:translate-x-3' : 'size-4 data-[state=checked]:translate-x-4',
        )}
      />
    </RadixSwitch.Root>
  )

  if (!label) return control
  return (
    <label
      htmlFor={switchId}
      className={cn(
        'inline-flex cursor-pointer items-center gap-2 text-sm text-foreground select-none',
        blocked && 'cursor-not-allowed opacity-55',
        className,
      )}
    >
      {control}
      <span className={isLabelHidden ? 'sr-only' : undefined}>{label}</span>
    </label>
  )
}

export function ToggleButton({
  pressed,
  isSelected,
  onPressedChange,
  onChange,
  label,
  icon,
  children,
  size = 'sm',
  variant = 'outline',
  disabled,
  isDisabled,
  className,
  ...props
}: Omit<React.ComponentProps<typeof RadixToggle.Root>, 'onChange' | 'pressed'> & {
  pressed?: boolean
  isSelected?: boolean
  onPressedChange?: (pressed: boolean) => void
  onChange?: (pressed: boolean) => void
  label?: React.ReactNode
  icon?: React.ReactNode
  size?: 'sm' | 'md'
  variant?: 'outline' | 'ghost'
  isDisabled?: boolean
}) {
  const active = pressed ?? isSelected ?? false
  const handle = (next: boolean) => {
    onPressedChange?.(next)
    onChange?.(next)
  }
  return (
    <RadixToggle.Root
      pressed={active}
      disabled={Boolean(disabled || isDisabled)}
      onPressedChange={handle}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg font-medium transition-all outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
        variant === 'outline'
          ? 'border border-border bg-card text-ink-secondary shadow-2xs hover:bg-surface-hover hover:text-foreground data-[state=on]:border-primary/40 data-[state=on]:bg-primary/8 data-[state=on]:text-primary'
          : 'text-ink-secondary hover:bg-surface-hover hover:text-foreground data-[state=on]:bg-primary/10 data-[state=on]:text-primary',
        className,
      )}
      {...props}
    >
      {icon}
      {children ?? label}
    </RadixToggle.Root>
  )
}
