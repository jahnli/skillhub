import type { SkillSource } from '@/api/types'
import { normalizeSearchQuery } from '@/shared/lib/search-query'

export interface RepositorySearch {
  view?: 'repositories'
  repositoryId?: string
  repositoryPage?: number
  memberQuery?: string
  snapshotId?: string
  repositoryTab?: 'history'
}

export interface MarketSearch extends RepositorySearch {
  q: string
  publicOnly?: true
  namespace?: string
  label?: string
  source?: SkillSource
  sort: string
  page: number
  starredOnly: boolean
}

function pageNumber(value: unknown): number {
  const page = Number(value)
  return Number.isInteger(page) && page >= 0 && page <= 2147483647 ? page : 0
}

function resourceId(value: unknown): string | undefined {
  const id = String(value ?? '')
  return /^[1-9][0-9]{0,18}$/.test(id) ? id : undefined
}

export function validateMarketSearch(search: Record<string, unknown>): MarketSearch {
  const source = search.source === 'platform' || search.source === 'github' || search.source === 'all' ? search.source : undefined
  const starredOnly = search.starredOnly === true || search.starredOnly === 'true'
  const repositories = source === 'github' && !starredOnly && search.view === 'repositories'
  const namespace = typeof search.namespace === 'string' ? search.namespace.replace(/^@/, '') || undefined : undefined
  const publicOnly = !namespace && (search.publicOnly === true || search.publicOnly === 'true')
  return {
    q: normalizeSearchQuery(typeof search.q === 'string' ? search.q : ''),
    namespace,
    publicOnly: publicOnly || undefined,
    label: typeof search.label === 'string' && search.label ? search.label : undefined,
    source,
    sort: typeof search.sort === 'string' && search.sort ? search.sort : 'newest',
    page: pageNumber(search.page),
    starredOnly,
    ...(repositories ? {
      view: 'repositories' as const,
      repositoryId: resourceId(search.repositoryId),
      repositoryPage: pageNumber(search.repositoryPage) || undefined,
      snapshotId: resourceId(search.snapshotId),
      repositoryTab: search.repositoryTab === 'history' ? 'history' as const : undefined,
      memberQuery: typeof search.memberQuery === 'string' ? normalizeSearchQuery(search.memberQuery) || undefined : undefined,
    } : {}),
  }
}

export function legacyGithubMarketSearch(search: Record<string, unknown>): MarketSearch {
  return validateMarketSearch({
    ...search,
    source: 'github',
    namespace: search.view === 'repositories' ? undefined : 'github',
    label: undefined,
    starredOnly: false,
    sort: search.sort === 'downloads' ? 'downloads' : 'newest',
  })
}
