import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, pcRequest } from '@/lib/api'

type Task = { orderId: string; slotId: string; name: string; direction?: string; deadline?: string; assetIds: string[] }
const base = '/portal/creator'
const field = 'block w-full rounded-lg border bg-card px-3 py-2'

export function CreatorTasks() {
  const [token,setToken] = useState(() => sessionStorage.getItem('creator-session') || '')
  const [tasks,setTasks] = useState<Task[]>([])
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  const [reload,setReload] = useState(0)
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    setLoading(true)
    setError('')
    pcRequest<Task[]>('/tasks', {base, token, signal:controller.signal}).then(setTasks).catch(e => {
      if (controller.signal.aborted) return
      if (e instanceof ApiError && e.status === 401) {
        sessionStorage.removeItem('creator-session')
        setToken('')
        setTasks([])
      }
      setError(e.message)
    }).finally(() => {if (!controller.signal.aborted) setLoading(false)})
    return () => controller.abort()
  }, [token,reload])
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setLoading(true)
    setError('')
    try {
      const result = await pcRequest<{token:string}>('/login',{base,method:'POST',body:Object.fromEntries(data)})
      sessionStorage.setItem('creator-session',result.token)
      setToken(result.token)
    } catch(e) {setError(e instanceof Error ? e.message : '登录失败')}
    finally {setLoading(false)}
  }
  async function logout() {
    try {
      await pcRequest('/logout',{base,token,method:'POST'})
      sessionStorage.removeItem('creator-session')
      setToken('')
      setTasks([])
      setError('')
    } catch(e) {setError(e instanceof Error ? e.message : '退出失败')}
  }
  async function download(row: Task, id: string) {
    setError('')
    try {
      const response = await fetch(`${base}/orders/${row.orderId}/tasks/${row.slotId}/assets/${id}`, {headers:{Authorization:'Bearer '+token}})
      if (!response.ok || response.headers.get('content-type')?.includes('application/json')) throw new Error('素材已不可下载')
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href=url
      const name = response.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
      link.download = name ? decodeURIComponent(name) : '任务素材-'+id
      link.click()
      setTimeout(() => URL.revokeObjectURL(url),30000)
    } catch(e) {setError(e instanceof Error ? e.message : '下载失败')}
  }
  return <main className="mx-auto max-w-2xl space-y-5 p-6">
    <header className="flex items-center justify-between"><h1 className="text-xl font-semibold">{token ? '我的创作任务' : '创作者登录'}</h1>
      {token && <button type="button" className="text-sm text-primary" onClick={logout}>退出</button>}</header>
    {error && <div role="alert">{error} {token && <button onClick={()=>setReload(value=>value+1)}>重试</button>}</div>}
    {!token ? <form className="max-w-sm space-y-4" onSubmit={signIn}>
      <label className="block">账号<input className={field} name="username" autoComplete="username" required /></label>
      <label className="block">密码<input className={field} name="password" type="password" autoComplete="current-password" required /></label>
      <button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" disabled={loading}>登录</button>
    </form> : loading ? <p role="status">正在加载任务…</p> : <section className="space-y-3">
      {!error && tasks.length === 0 && <p>暂无分配给你的任务</p>}
      {tasks.map(row=><article key={row.slotId} className="space-y-2 rounded-xl border bg-card p-4">
        <h2 className="font-semibold">{row.name}</h2><p>{row.deadline ? '交期 '+row.deadline.slice(0,10) : '交期待约定'}</p>
        {row.direction && <p>{row.direction}</p>}{row.assetIds.map((id,i)=><button key={id} className="mr-3 text-primary" onClick={()=>download(row,id)}>下载素材 {i+1}</button>)}
      </article>)}
    </section>}
  </main>
}
