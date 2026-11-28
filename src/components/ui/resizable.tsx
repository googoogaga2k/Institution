import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ResizableProps {
  size: number
  minSize: number
  maxSize?: number
  onResize: (next: number) => void
}

export function useResizable({
  defaultSize,
  minSize = 240,
  maxSize,
  onSizeChange,
}: {
  defaultSize: number
  minSize?: number
  maxSize?: number
  onSizeChange?: (size: number) => void
}) {
  const [size, setSize] = React.useState(defaultSize)

  const clamp = React.useCallback(
    (next: number) => {
      const upper = maxSize !== undefined ? Math.max(minSize, maxSize) : Number.POSITIVE_INFINITY
      return Math.min(upper, Math.max(minSize, Math.round(next)))
    },
    [minSize, maxSize],
  )

  const resize = React.useCallback(
    (next: number) => {
      const clamped = clamp(next)
      setSize(clamped)
      onSizeChange?.(clamped)
    },
    [clamp, onSizeChange],
  )

  return {
    size,
    resize,
    props: { size, minSize, maxSize, onResize: resize } satisfies ResizableProps,
  }
}

export function ResizeHandle({
  direction = 'horizontal',
  isReversed = false,
  hasDivider = true,
  resizable,
  label = '调整宽度',
  className,
}: {
  direction?: 'horizontal' | 'vertical'
  isReversed?: boolean
  hasDivider?: boolean
  pillPlacement?: 'start' | 'end' | 'center'
  resizable: ResizableProps
  label?: string
  className?: string
}) {
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    const startPos = direction === 'horizontal' ? event.clientX : event.clientY
    const startSize = resizable.size

    const onMove = (moveEvent: PointerEvent) => {
      const currentPos = direction === 'horizontal' ? moveEvent.clientX : moveEvent.clientY
      const delta = currentPos - startPos
      resizable.onResize(startSize + (isReversed ? -delta : delta))
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={direction === 'horizontal' ? 'vertical' : 'horizontal'}
      aria-valuenow={resizable.size}
      aria-valuemin={resizable.minSize}
      aria-valuemax={resizable.maxSize}
      onPointerDown={startDrag}
      onKeyDown={e => {
        const step = e.shiftKey ? 32 : 12
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          resizable.onResize(resizable.size + (isReversed ? step : -step))
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          resizable.onResize(resizable.size + (isReversed ? -step : step))
        }
      }}
      className={cn(
        'group relative flex shrink-0 touch-none items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-ring',
        direction === 'horizontal' ? 'w-2 cursor-col-resize' : 'h-2 cursor-row-resize',
        hasDivider && (direction === 'horizontal' ? 'border-l border-border' : 'border-t border-border'),
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'rounded-full bg-border transition-colors group-hover:bg-primary/60',
          direction === 'horizontal' ? 'h-8 w-1' : 'h-1 w-8',
        )}
      />
    </div>
  )
}
