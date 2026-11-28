import { useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Check, Plus, X } from 'lucide-react'
import { PageContent } from '@/components/layout/app-shell'
import { plazaPanel } from '@/components/layout/plaza'
import { OperatingMatrix, fieldClass, panelClass } from '@/components/compare-workspace'
import { CreatorCandidatePanel } from '@/components/creator-candidate-panel'
import { CreatorCooperationPanel } from '@/components/creator-cooperation-panel'
import { KeywordInput } from '@/components/keyword-input'
import { CreatorIdentity } from '@/components/creator-identity'
import { CreatorPosts } from '@/components/creator-posts'
import { DataPlaceholder, PanelFeedback } from '@/components/data-state'
import { FundComparePicker } from '@/components/fund-compare-picker'
import { plazaFilterPill } from '@/components/plaza-platform-filter'
import { PlatformIcon } from '@/components/platform-icon'
import { Skeleton } from '@/components/page-skeleton'
import { useCompare, COMPARE_MAX } from '@/lib/compare'
import { useCompareRows } from '@/lib/compare-api'
import { creatorCandidates, useCreatorCandidates } from '@/lib/creator-candidates'
import { contentApi } from '@/lib/content-api'
import { creatorApi, creatorKeys } from '@/lib/creator-api'
import { creatorDisplayName, creatorStylesLabel } from '@/lib/creator-labels'
import { peerApi, peerKeys } from '@/lib/peer-api'
import { EMPTY, num } from '@/lib/format'
import { isAntPlatform } from './fund-platform-trend'
import { boardNames, evaluationNumber, evaluationPct, evaluationReturn, evaluationScore, mainAge, privateRate, useCreatorEvaluations } from '@/lib/creator-evaluation'
import { CreatorRiskLevel } from './creator-evaluation'

const own = { self: true, sort: 'antHolders:desc', pageNum: 1 }

export function CreatorCompare() {
  const search = useSearch({ from: '/_authenticated/creator-compare' })
  const navigate = useNavigate({ from: '/creator-compare' })
  const update = (patch: Partial<typeof search>) => void navigate({ search: old => ({ ...old, ...patch }), replace: true, resetScroll: false })
  const ids = [...new Set((search.ids ?? '').split(',').filter(id => /^[1-9]\d{0,18}$/.test(id)))].slice(0, COMPARE_MAX)
  const basket = useCompare()
  const candidates = useCreatorCandidates()
  const candidateIds = new Set(candidates.map(item => item.id))

  const [keyword, setKeyword] = useState('')
  const catalog = useQuery({ queryKey: peerKeys.plaza(own), queryFn: ({ signal }) => peerApi.plaza(own, signal), staleTime: 60000 })
  const platforms = catalog.data?.platforms ?? []
  const platform = platforms.find(p => p.id === search.platform) ?? platforms.find(isAntPlatform) ?? platforms[0]
  const params = { q: keyword, platform: platform?.id }
  const matches = useQuery({ queryKey: creatorKeys.list(params), queryFn: ({ signal }) => creatorApi.list(params, signal), enabled: !!keyword && !!platform })
  const profiles = useQueries({
    queries: ids.map(id => ({
      queryKey: creatorKeys.detail(id),
      queryFn: ({ signal }: { signal: AbortSignal }) => creatorApi.profile(id, signal),
      staleTime: 60000,
    })),
  })
  const evaluation = useCreatorEvaluations(ids)
  const target = useCompareRows('fund', search.fund ? [search.fund] : [])
  const targetName = target.data?.funds[0]?.name ?? search.fund
  const samples = useQuery({
    queryKey: ['contents', 'creator-compare', ids, platform?.id, search.fund],
    queryFn: ({ signal }) => contentApi.creatorComparison(ids, platform!.id, search.fund, signal),
    enabled: ids.length > 0 && !!platform,
    staleTime: 60000,
  })
  const data = samples.data
  const columns = ids.map((id, i) => ({
    key: id,
    title: creatorDisplayName(profiles[i].data?.name ?? basket.find(x => x.kind === 'creator' && x.id === id)?.name, id),
  }))
  const samplesById = new Map(data?.creators.map(row => [row.id, row]))
  const cooperationById = new Map(data?.creators.map(row => [row.id, row.cooperation]))
  const fallback = data && !data.visible ? '当前范围无可见数据' : '未披露'
  const holdings = useQuery({
    queryKey: creatorKeys.fundHolders(search.fund ? [search.fund] : []),
    queryFn: ({ signal }) => creatorApi.fundHolders([search.fund!], signal),
    enabled: !!search.fund && ids.length > 0,
  })

  const rows = [
    {
      label: '可见关联原帖',
      cells: ids.map(id => {
        const sample = samplesById.get(id)
        return sample ? sample.count + ' 篇' : fallback
      }),
    },
    {
      label: '单篇阅读中位数',
      hint: '只计算阅读数已披露的关联原帖',
      cells: ids.map(id => {
        const sample = samplesById.get(id)
        return sample?.medianReads != null ? (
          <>
            <strong>{num(sample.medianReads, Number.isInteger(sample.medianReads) ? 0 : 1)} 次</strong>
            <small className="mt-0.5 block text-muted-foreground">{sample.readSamples} / {sample.count} 篇披露阅读数</small>
          </>
        ) : fallback
      }),
    },
    {
      label: '最近关联内容',
      cells: ids.map(id => {
        const post = samplesById.get(id)?.recent[0]
        return post?.publishedAt?.slice(0, 10) ?? (post?.observedAt ? '采集于 ' + post.observedAt.slice(0, 10) : '未观察到')
      }),
    },
  ]

  const sharedCatalog = evaluation.data?.catalog
  const labels = boardNames(sharedCatalog)
  const assessments = ids.map(id => evaluation.data?.rows[id])
  const assessmentRows = [
    { label: '风险等级', cells: assessments.map(item => <CreatorRiskLevel level={item?.risk} />) },
    { label: '达人风格', cells: assessments.map(item => item?.manual?.styles?.join('、') || EMPTY) },
    { label: '团队情况', cells: assessments.map(item => {
      const team = item?.manual?.team
      return team ? team.type + (team.size == null ? '' : ' · ' + team.size + ' 人') : EMPTY
    }) },
    { label: '粉丝专业程度', cells: assessments.map(item => item?.manual?.audienceLevel ?? EMPTY) },
    { label: '粉丝性别占比', cells: assessments.map(item => {
      const male = evaluationNumber(item?.manual?.malePct)
      return male == null ? EMPTY : '男 ' + evaluationPct(male) + ' · 女 ' + evaluationPct(100 - male)
    }) },
    { label: '粉丝年龄分布', cells: assessments.map(item => {
      const age = mainAge(item, sharedCatalog)
      const values = item?.manual?.ageDistribution
      return age && values ? <div className="ml-auto max-w-60 space-y-1">
        <strong>主力 {age}</strong>
        <div className="flex flex-wrap justify-end gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          {sharedCatalog?.enums.ageGroups?.map((range, i) => <span key={range}>{range} {evaluationPct(values[i])}</span>)}
        </div>
      </div> : EMPTY
    }) },
    { label: '商务配合度', cells: assessments.map(item => evaluationScore(item?.manual?.cooperationScore)) },
    { label: '投放效果', cells: assessments.map(item => evaluationScore(item?.manual?.campaignScore)) },
    { label: '历史合作次数', cells: assessments.map(item => item?.totalCooperations == null ? EMPTY : item.totalCooperations + ' 次') },
    { label: '私域转化率', cells: assessments.map(item => privateRate(item?.manual)) },
    { label: '活动能力', cells: assessments.map(item => item?.manual?.activities?.join('、') || EMPTY) },
    { label: '持仓更新频率', cells: assessments.map(item => item?.analytics?.frequency ?? EMPTY) },
    { label: '近一年收益率', cells: assessments.map(item => evaluationReturn(item?.analytics?.annualReturn)) },
    { label: '主要收益基金品类', cells: assessments.map(item => item?.analytics?.fundTypes.map(row => row.label).join('、') || EMPTY) },
    { label: '主要收益板块', cells: assessments.map(item => item?.analytics?.boards.map(row => row.label).join('、') || EMPTY) },
    { label: '意向/看好板块', cells: assessments.map(item =>
      item?.manual?.intentBoards?.map(code => labels.get(code)).filter(Boolean).join('、') || EMPTY) },
  ]

  const failures = profiles.filter(q => q.isError)
  const setIds = (next: string[]) => update({ ids: next.join(',') || undefined })

  const toggleCandidate = (id: string, index: number) => {
    const sample = samplesById.get(id)
    const profile = profiles[index]?.data
    creatorCandidates.toggle({
      id,
      name: columns[index].title,
      avatarUrl: profile?.avatarUrl,
      styleTags: profile?.styleTags,
      platformId: platform?.id,
      platformName: platform?.name,
      fundCode: search.fund,
      fundName: targetName,
      postCount: sample?.count,
      medianReads: sample?.medianReads,
      readSamples: sample?.readSamples,
    })
  }

  return (
    <PageContent nav="/creators" title="达人对比">
      <section className="mx-auto flex w-full max-w-[100rem] flex-col gap-3 py-3 sm:py-4">
        {/* 单条紧凑筛选区：平台 + 产品 + 搜索 + 已选达人，让首屏直接呈现阅读中位数与近期同类原帖 */}
        <section aria-label="对比筛选区" className={plazaPanel + ' space-y-2.5 p-3'}>
          <div className="flex flex-wrap items-center gap-2">
            <fieldset aria-label="内容来源平台" className="flex flex-wrap items-center gap-1">
              {platforms.map(p => (
                <button
                  type="button"
                  key={p.id}
                  className={plazaFilterPill}
                  aria-pressed={p.id === platform?.id}
                  onClick={() => update({ platform: p.id })}
                >
                  <PlatformIcon name={p.name} />
                  {p.name}
                </button>
              ))}
            </fieldset>

            <span className="hidden h-4 w-px bg-border/70 sm:inline-block" aria-hidden="true" />

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <FundComparePicker
                selected={search.fund ? [search.fund] : []}
                buttonLabel={search.fund ? '切换产品' : '选择目标基金'}
                onAdd={fund => update({ fund })}
              />
              {search.fund ? (
                <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-2.5 font-medium">
                  <Link className="text-primary hover:underline" to="/fund/$code" params={{ code: search.fund }}>
                    {targetName} · {search.fund}
                  </Link>
                  <button type="button" aria-label="清除目标基金" onClick={() => update({ fund: undefined })}>
                    <X size={13} />
                  </button>
                </span>
              ) : (
                <span className="text-muted-foreground">范围：本公司基金</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <KeywordInput label="搜索达人" placeholder="输入达人名称，回车添加" value={keyword} onSearch={setKeyword} />
              {keyword && (
                <select
                  aria-label="添加达人"
                  value=""
                  className={fieldClass}
                  disabled={ids.length >= COMPARE_MAX}
                  onChange={e => {
                    if (e.target.value) {
                      setIds([...ids, e.target.value])
                      setKeyword('')
                    }
                  }}
                >
                  <option value="">{matches.isPending ? '正在搜索' : matches.data?.rows.length ? '选择达人' : '无匹配达人'}</option>
                  {matches.data?.rows
                    .filter(r => !ids.includes(r.id))
                    .map(r => (
                      <option key={r.id} value={r.id}>
                        {creatorDisplayName(r.name, r.id)}
                      </option>
                    ))}
                </select>
              )}
            </div>

            <nav aria-label="对比板块" className="ml-auto hidden items-center gap-1 text-xs xl:flex">
              <Link to="/fund-compare" className="rounded-full px-2.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                基金对比
              </Link>
              <Link to="/company-compare" className="rounded-full px-2.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground">
                公司对比
              </Link>
              <span aria-current="page" className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                达人对比
              </span>
            </nav>
          </div>

          {catalog.isError && !ids.length && <PanelFeedback title="平台名录读取失败" onRetry={() => void catalog.refetch()} />}
          {matches.isError && keyword && <PanelFeedback title="达人搜索失败" onRetry={() => void matches.refetch()} />}

          {ids.length > 0 && (
            <ul className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
              {ids.map((id, i) => {
                const inCandidate = candidateIds.has(id)
                return (
                  <li key={id} className="flex items-center gap-2.5 rounded-xl border border-border/65 bg-card/70 px-2.5 py-1.5">
                    <CreatorIdentity
                      id={id}
                      name={columns[i].title}
                      avatar={profiles[i].data?.avatarUrl}
                      subtitle={creatorStylesLabel(profiles[i].data?.styleTags)}
                    />
                    <button
                      type="button"
                      onClick={() => toggleCandidate(id, i)}
                      aria-pressed={inCandidate}
                      className={`inline-flex min-h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                        inCandidate
                          ? 'bg-negative/12 text-negative'
                          : 'border border-border bg-card text-foreground/80 hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      {inCandidate ? <Check size={12} /> : <Plus size={12} />}
                      {inCandidate ? '已加入候选' : '加入候选'}
                    </button>
                    <button
                      type="button"
                      aria-label={'移除' + columns[i].title}
                      onClick={() => setIds(ids.filter(x => x !== id))}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X size={14} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {failures.length > 0 && <PanelFeedback title="部分达人资料读取失败" onRetry={() => failures.forEach(q => void q.refetch())} />}
        </section>

        {!ids.length ? (
          <DataPlaceholder title="搜索达人或从达人库加入对比" />
        ) : (
          <>
            <section className={panelClass} aria-label="综合评估对比">
              <header className="flex items-center justify-between">
                <h2 className="panel-title-art">综合评估对比</h2>
              </header>
              {evaluation.isError ? <PanelFeedback title="达人评估加载失败" onRetry={() => void evaluation.refetch()} />
                : evaluation.isPending ? <Skeleton className="h-52" />
                  : <OperatingMatrix label="达人综合评估对比" indicatorLabel="评估维度" rows={assessmentRows}
                    columns={columns.map(column => ({ ...column, title: <Link to="/creators/$creatorId" params={{ creatorId: column.key }}
                      hash="creator-evaluation" className="hover:text-primary">{column.title}</Link> }))} />}
            </section>
            <section className={panelClass}>
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="panel-title-art">合作前 · 内容表现</h2>
                  <span className="text-xs text-muted-foreground">
                    {platform?.name || '当前平台'} · {search.fund ? `目标份额 ${search.fund}` : '可见关联原帖'} · 阅读只计已披露样本
                  </span>
                </div>
                {data && <small className="figure text-muted-foreground">{data.from} 至 {data.through}</small>}
              </header>
              {catalog.isError ? (
                <PanelFeedback title="平台名录读取失败" onRetry={() => void catalog.refetch()} />
              ) : catalog.isSuccess && !platform ? (
                <DataPlaceholder title="当前范围暂无可用平台" />
              ) : samples.isError ? (
                <PanelFeedback title="达人关联内容读取失败" onRetry={() => void samples.refetch()} />
              ) : !data ? (
                <Skeleton className="h-36" />
              ) : data.visible ? (
                <OperatingMatrix label="达人发布内容对比" columns={columns} rows={rows} />
              ) : (
                <DataPlaceholder title="当前账户范围内没有可比较的目标产品" />
              )}

              {data?.visible && (
                <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {columns.map((c, idx) => {
                    const inCandidate = candidateIds.has(c.key)
                    return (
                      <article key={c.key} className="min-w-0 overflow-hidden rounded-xl border border-border/70">
                        <div className="flex items-center justify-between gap-2 bg-accent/50 px-3.5 py-2">
                          <h3 className="card-title-art truncate">{c.title} · 近期同类原帖</h3>
                          <button
                            type="button"
                            onClick={() => toggleCandidate(c.key, idx)}
                            aria-pressed={inCandidate}
                            className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium ${
                              inCandidate
                                ? 'bg-negative/12 text-negative'
                                : 'border border-border bg-card text-foreground/80 hover:border-primary/40 hover:text-primary'
                            }`}
                          >
                            {inCandidate ? <Check size={11} /> : <Plus size={11} />}
                            {inCandidate ? '已加入候选' : '加入候选'}
                          </button>
                        </div>
                        {samplesById.get(c.key)?.recent.length ? (
                          <CreatorPosts posts={samplesById.get(c.key)!.recent} />
                        ) : (
                          <DataPlaceholder size="compact" title="未观察到相关原帖" />
                        )}
                      </article>
                    )
                  })}
                </section>
              )}
            </section>

            {search.fund && (
              <section className={panelClass}>
                <h2 className="panel-title-art">目标基金持仓</h2>
                {holdings.isError ? (
                  <PanelFeedback title="持仓快照读取失败" onRetry={() => void holdings.refetch()} />
                ) : holdings.isPending ? (
                  <Skeleton className="h-24" />
                ) : (
                  <OperatingMatrix
                    label="已观察个人持仓"
                    columns={columns}
                    rows={[
                      {
                        label: '最近可见持仓',
                        cells: ids.map(id => {
                          const h = holdings.data?.[search.fund!]?.find(r => r.id === id)
                          return h ? (
                            <>
                              {h.amount == null ? '金额未披露' : num(Number(h.amount), 2) + ' 元'}
                              <small className="block text-muted-foreground">{h.date}</small>
                            </>
                          ) : (
                            '未观察到'
                          )
                        }),
                      },
                    ]}
                  />
                )}
              </section>
            )}

            <CreatorCooperationPanel columns={columns} cooperationById={cooperationById} />
          </>
        )}
        <CreatorCandidatePanel />
      </section>
    </PageContent>
  )
}
