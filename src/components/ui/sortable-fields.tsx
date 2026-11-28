import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Field = { key: string; label: string; locked?: boolean }

function SortableField({ field, children }: { field: Field; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: field.key })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
      className={cn('relative flex items-center gap-1', isDragging && 'z-10 rounded-md bg-muted')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={'调整「' + field.label + '」的顺序'}
        className="inline-flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-ink-secondary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
      >
        <GripVertical size={14} aria-hidden />
      </button>
      {children}
    </li>
  )
}

export function SortableFields({ fields, renderField, onReorder }: {
  fields: readonly Field[]
  renderField: (field: Field) => ReactNode
  onReorder: (keys: string[]) => void
}) {
  const keys = fields.filter(field => !field.locked).map(field => field.key)
  const labels = new Map(fields.map(field => [field.key, field.label]))
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        screenReaderInstructions: { draggable: '按空格或 Enter 拿起字段，使用方向键移动，再按空格或 Enter 放下。按 Escape 取消。' },
        announcements: {
          onDragStart: ({ active }) => '已拿起' + labels.get(String(active.id)),
          onDragOver: ({ over }) => over ? '移至' + labels.get(String(over.id)) + '的位置' : undefined,
          onDragEnd: ({ active, over }) => over && active.id !== over.id
            ? '已调整' + labels.get(String(active.id)) + '的顺序' : '字段顺序未改变',
          onDragCancel: () => '已取消调整字段顺序',
        },
      }}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return
        const from = keys.indexOf(String(active.id))
        const to = keys.indexOf(String(over.id))
        if (from >= 0 && to >= 0) onReorder(arrayMove(keys, from, to))
      }}
    >
      <SortableContext items={keys} strategy={verticalListSortingStrategy}>
        <ul className="space-y-1">
          {fields.map(field => field.locked ? (
            <li key={field.key} className="flex items-center gap-1 ps-6">{renderField(field)}</li>
          ) : (
            <SortableField key={field.key} field={field}>{renderField(field)}</SortableField>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
