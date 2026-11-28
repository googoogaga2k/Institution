import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ClipboardList, X } from 'lucide-react'
import type { FundTask } from '@/lib/fund-operations'
import type { Dossier } from '@/lib/product-api'

export const fundTaskTypes = [
  {
    title: '蚂蚁理财金选物料',
    category: '产品详情页设计',
    deliverable: '金选推荐位图文物料',
    platforms: ['蚂蚁财富社区'],
  },
  {
    title: '下跌陪伴安抚长图',
    category: '下跌陪伴',
    deliverable: '持有人陪伴长图',
    platforms: ['蚂蚁财富社区'],
  },
]

export function FundTaskDialog({
  dossier,
  isOwn,
  seed,
  close,
}: {
  dossier: Dossier
  isOwn: boolean
  seed: FundTask
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const [task, setTask] = useState(seed)
  const [brief, setBrief] = useState(seed.brief)
  const choices = fundTaskTypes.some((t) => t.title === seed.title) ? fundTaskTypes : [seed, ...fundTaskTypes]
  const channels = [...new Set(['蚂蚁财富社区', '小红书', '天天基金', '雪球', '公众号', ...seed.platforms])]
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  function next() {
    const description = [
      '基金档案：' + (dossier.name || dossier.code) + '（' + dossier.code + '）',
      brief.trim(),
    ]
      .filter(Boolean)
      .join('\n')
    void navigate({
      to: '/account',
      search: {
        create: true,
        fund: isOwn ? dossier.code : undefined,
        subject: (dossier.name || dossier.code) + ' · ' + task.title,
        evidence: seed.evidence,
      },
      state: {
        fundOrder: {
          category: task.category,
          deliverable: task.deliverable,
          platforms: task.platforms,
          description,
          instructions: '',
        },
      },
    })
  }
  return (
    <dialog
      ref={ref}
      onClose={close}
      aria-labelledby="fund-task-heading"
      className="fixed inset-0 m-auto w-full max-w-lg rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-foreground/30"
    >
      <header className="mb-5 flex items-center justify-between">
        <h2 id="fund-task-heading" className="flex items-center gap-2 text-lg font-bold">
          <ClipboardList className="text-primary" />
          发起专属运营需求
        </h2>
        <button aria-label="关闭需求" onClick={() => ref.current?.close()}>
          <X size={18} />
        </button>
      </header>
      <p className="mb-4 text-sm text-muted-foreground">
        {dossier.name} · {dossier.code}
      </p>
      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-semibold">需求类型</legend>
        <section className="flex flex-wrap gap-2">
          {choices.map((c) => (
            <button
              key={c.title}
              aria-pressed={task.title === c.title}
              className={choiceClass}
              onClick={() =>
                setTask({
                  ...c,
                  platforms: seed.platforms.length ? seed.platforms : c.platforms,
                  brief: seed.brief,
                })
              }
            >
              {c.title}
            </button>
          ))}
        </section>
      </fieldset>
      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-semibold">目标渠道</legend>
        <section className="flex flex-wrap gap-3">
          {channels.map((c) => (
            <label key={c} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={task.platforms.includes(c)}
                onChange={(e) =>
                  setTask({
                    ...task,
                    platforms: e.target.checked
                      ? [...task.platforms, c]
                      : task.platforms.filter((p) => p !== c),
                  })
                }
              />
              {c === '蚂蚁财富社区' ? '蚂蚁财富' : c}
            </label>
          ))}
        </section>
      </fieldset>
      <label className="mb-3 block text-sm font-semibold">
        需求正文
        <textarea
          className="mt-2 block w-full rounded-lg border border-border bg-background p-3 text-sm font-normal"
          maxLength={900}
          rows={4}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
        />
      </label>
      <footer className="mt-5 flex justify-end gap-2">
        <button className={choiceClass} onClick={() => ref.current?.close()}>
          取消
        </button>
        <button className={solidButton} disabled={!task.platforms.length} onClick={next}>
          填写委托
        </button>
      </footer>
    </dialog>
  )
}
export const choiceClass =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium transition-colors hover:border-primary/50 hover:text-primary aria-pressed:border-primary/40 aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:opacity-50'
export const solidButton =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50'
