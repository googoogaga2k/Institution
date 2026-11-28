import { useQuery } from '@tanstack/react-query'
import { collectedPath, readFieldPage, useCollectedRun, type CollectedField } from './collected-data'

/** 仅索引机构端接口已授权的字段。路径带数组下标，同名字段不会跨笔记、交易或持仓串联。 */
export class CreatorFields {
  private readonly values = new Map<string, string>()
  private readonly members = new Map<string, string[]>()

  constructor(fields: CollectedField[]) {
    for (const field of fields) {
      const path = field.jsonPointer
      const parent = path.slice(0, path.lastIndexOf('/'))
      const siblings = this.members.get(parent) ?? []
      siblings.push(path)
      this.members.set(parent, siblings)
      if (field.scalarValue != null && !['array', 'object', 'null'].includes(field.nodeType)) {
        this.values.set(path, field.scalarValue)
      }
    }
  }

  text(path: string) { return this.values.get(path)?.trim() || undefined }
  number(path: string) {
    const text = this.text(path)
    return text && Number.isFinite(Number(text)) ? Number(text) : null
  }
  children(path: string) { return this.members.get(path) ?? [] }
  entries() { return this.values.entries() }
}

export function useCreatorFields(id: string, operation: string, filter: string, enabled = true, selectedReply?: number) {
  const run = useCollectedRun('creators', id)
  const sources = (run.data?.sources ?? []).filter(item => item.op.split('.').at(-1) === operation)
  const source = sources.find(item => item.replyNo === selectedReply) ?? sources[0]
  const runId = run.data?.runId
  const path = collectedPath('creators', id)
  const query = useQuery({
    queryKey: ['collected-data', path, runId, source?.replyNo, source?.schemaVersion, 'section', filter],
    enabled: enabled && !!source && !!runId,
    queryFn: async ({ signal }) => {
      const fields: CollectedField[] = []
      let cursor: number | null = null
      do {
        const page = await readFieldPage(path, runId!, source!, filter, cursor, signal, 200)
        fields.push(...page.items)
        if (page.nextAfterNode != null && cursor != null && page.nextAfterNode <= cursor) throw new Error('采集字段分页异常')
        cursor = page.nextAfterNode
      } while (cursor != null)
      return new CreatorFields(fields)
    },
    staleTime: Infinity,
  })
  return { data: query.data, loading: run.isPending || (!!source && enabled && query.isPending),
    failed: run.isError || query.isError, retry: () => run.isError ? run.refetch() : query.refetch(),
    sources, source, finishedAt: run.data?.finishedAt }
}

const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' })
const time = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export function beijingDate(raw?: string | null, withTime = false): string | undefined {
  if (!raw) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  if (/^\d{8}$/.test(raw)) return raw.slice(0, 4) + '-' + raw.slice(4, 6) + '-' + raw.slice(6)
  // 业务接口的无偏移量时间是北京时间；采集报文也可明确返回 UTC 或毫秒时间戳。
  if (/^\d+$/.test(raw) && !/^\d{10}$|^\d{13}$/.test(raw)) return undefined
  const instant = /^\d{10}$|^\d{13}$/.test(raw) ? new Date(Number(raw) * (raw.length === 10 ? 1000 : 1))
    : new Date(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(raw) ? raw.replace(' ', 'T') + '+08:00' : raw)
  if (!Number.isFinite(instant.getTime())) return undefined
  return (withTime ? time : date).format(instant)
}

export function publicHttpsUrl(raw?: string | null) {
  if (!raw) return undefined
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
}
