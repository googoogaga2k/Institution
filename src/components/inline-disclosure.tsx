import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/utils'

/**
 * 零抽屉页内展开面板：用高度与透明度过渡代替浮层抽屉，保持在表格/列表流中阅读与下穿。
 */
export function InlineDisclosure({
  open,
  id,
  children,
  className,
}: {
  open: boolean
  id?: string
  children: ReactNode
  className?: string
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className={cn('overflow-hidden', className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
