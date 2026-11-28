import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Dialog as RadixDialog } from 'radix-ui'
import * as React from 'react'

export interface LightboxMediaItem {
  src: string
  alt?: string
  caption?: string
}

export function useLightbox({
  media,
  hasZoom = true,
}: {
  media: LightboxMediaItem[]
  hasZoom?: boolean
}) {
  const [index, setIndex] = React.useState<number | null>(null)
  const [zoomed, setZoomed] = React.useState(false)

  const open = React.useCallback((idx: number) => {
    setZoomed(false)
    setIndex(idx)
  }, [])

  const close = React.useCallback(() => {
    setZoomed(false)
    setIndex(null)
  }, [])

  const current = index !== null ? media[index] : undefined
  const canPrev = index !== null && index > 0
  const canNext = index !== null && index < media.length - 1

  const element = (
    <RadixDialog.Root open={index !== null} onOpenChange={v => { if (!v) close() }}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm animate-in fade-in-0" />
        <RadixDialog.Content
          aria-label={current?.alt ?? '图片预览'}
          onKeyDown={e => {
            if (e.key === 'ArrowLeft' && canPrev && index !== null) {
              setZoomed(false)
              setIndex(index - 1)
            } else if (e.key === 'ArrowRight' && canNext && index !== null) {
              setZoomed(false)
              setIndex(index + 1)
            }
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 outline-none"
        >
          <RadixDialog.Title className="sr-only">{current?.alt ?? '图片预览'}</RadixDialog.Title>
          <RadixDialog.Description className="sr-only">{current?.caption ?? '样例大图查看'}</RadixDialog.Description>
          <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
            {hasZoom && (
              <button
                type="button"
                aria-label={zoomed ? '还原尺寸' : '放大查看'}
                onClick={() => setZoomed(z => !z)}
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
              >
                {zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
              </button>
            )}
            <button
              type="button"
              aria-label="关闭预览"
              onClick={close}
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <X size={18} />
            </button>
          </div>
          {canPrev && index !== null && (
            <button
              type="button"
              aria-label="上一张"
              onClick={() => {
                setZoomed(false)
                setIndex(index - 1)
              }}
              className="fixed left-4 top-1/2 z-10 inline-flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          {canNext && index !== null && (
            <button
              type="button"
              aria-label="下一张"
              onClick={() => {
                setZoomed(false)
                setIndex(index + 1)
              }}
              className="fixed right-4 top-1/2 z-10 inline-flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ChevronRight size={20} />
            </button>
          )}
          {current && (
            <div className="flex max-h-[86dvh] max-w-[92vw] flex-col items-center gap-3 overflow-auto">
              <img
                src={current.src}
                alt={current.alt ?? ''}
                onClick={() => { if (hasZoom) setZoomed(z => !z) }}
                className={
                  zoomed
                    ? 'max-w-none cursor-zoom-out rounded-lg shadow-2xl'
                    : 'max-h-[78dvh] max-w-full cursor-zoom-in rounded-lg object-contain shadow-2xl'
                }
              />
              {current.caption && (
                <p className="rounded-full bg-black/50 px-3 py-1 text-xs text-white/90">
                  {current.caption}
                </p>
              )}
            </div>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )

  return { open, close, element }
}
