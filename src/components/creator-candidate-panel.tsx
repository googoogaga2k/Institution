import { useState } from 'react'
import { fieldClass, panelClass } from '@/components/compare-workspace'
import { creatorCandidates, formatCandidateBrief, useCreatorCandidates } from '@/lib/creator-candidates'

export function CreatorCandidatePanel() {
  const items = useCreatorCandidates()
  const [notice, setNotice] = useState('')
  if (!items.length) return null
  const brief = formatCandidateBrief(items)

  async function copy() {
    try {
      await navigator.clipboard.writeText(brief)
      setNotice('名单已复制')
    } catch {
      setNotice('复制失败，请重试')
    }
  }

  return <section className={panelClass} aria-label="候选草稿">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="panel-title-art">候选草稿（{items.length}）</h2>
      <nav className="flex items-center gap-4 text-sm">
        <button type="button" onClick={copy}>复制名单</button>
      </nav>
    </header>
    {notice && <p role="status">{notice}</p>}
    <ul className="divide-y divide-border">{items.map(item => <li key={item.id} className="flex flex-wrap items-center gap-3 py-2">
      <strong>{item.name}</strong>
      <small>{[item.platformName,item.fundCode].filter(Boolean).join(' · ')}</small>
      <label className="flex flex-1 items-center gap-2 text-sm">选人理由
        <input className={fieldClass} value={item.reason ?? ''} maxLength={300}
          onChange={event => creatorCandidates.setReason(item.id, event.target.value)}/>
      </label>
      <button type="button" aria-label={'移除候选 '+item.name} onClick={() => creatorCandidates.remove(item.id)}>移除</button>
    </li>)}</ul>
  </section>
}
