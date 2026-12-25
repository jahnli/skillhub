import { useInfiniteQuery } from '@tanstack/react-query'
import { fetchJson } from '@/api/client'
import type { PagedResponse, SearchParams, SkillSource, SkillSummary } from '@/api/types'
import { buildSkillSearchUrl } from '@/shared/hooks/skill-query-helpers'

export type MarketSearchParams = Omit<SearchParams, 'starredOnly'>

export function getMarketSkillsKey(params: MarketSearchParams, viewer: string | null, language: string) {
  return ['skills', 'search', 'infinite', viewer, language, params] as const
}

export function useMarketSkills(params: MarketSearchParams, viewer: string | null, language: string, enabled: boolean) {
  const newest = params.sort === 'newest'
  return useInfiniteQuery({
    queryKey: getMarketSkillsKey(params, viewer, language),
    queryFn: ({ pageParam, signal }) => fetchJson<PagedResponse<SkillSummary>>(
      buildSkillSearchUrl({ ...params, page: pageParam }), { signal },
    ),
    initialPageParam: params.page ?? 0,
    getPreviousPageParam: (_first, _pages, page) => page > 0 ? page - 1 : undefined,
    getNextPageParam: (last, _pages, page) => {
      const size = last.size || params.size || 12
      return last.items.length > 0 && page * size + last.items.length < last.total ? page + 1 : undefined
    },
    enabled,
    // Keep the scroll-back cache for expanded lists; recheck the latest first page on return.
    staleTime: query => newest && (query.state.data?.pages.length ?? 0) <= 1 ? 0 : 30_000,
    refetchOnWindowFocus: newest,
    meta: { skipGlobalErrorHandler: true },
  })
}

export function getMarketSourceCounts(
  source: SkillSource, total: number | undefined, otherTotal: number | undefined,
): Partial<Record<SkillSource, number>> {
  if (total === undefined) return {}
  if (source === 'all' && total === 0) return { all: 0, platform: 0, github: 0 }
  if (otherTotal === undefined) return { [source]: total }

  // Every skill is either platform or GitHub managed. For "all" we query GitHub separately.
  if (source === 'all') {
    // Concurrent catalog updates can make two responses disagree.
    if (otherTotal > total) return { all: total }
    return { all: total, platform: total - otherTotal, github: otherTotal }
  }
  return {
    all: total + otherTotal,
    platform: source === 'platform' ? total : otherTotal,
    github: source === 'github' ? total : otherTotal,
  }
}

export function flattenMarketSkills(pages: PagedResponse<SkillSummary>[] | undefined) {
  const skills = new Map<number, SkillSummary>()
  for (const page of pages ?? []) {
    for (const skill of page.items) if (!skills.has(skill.id)) skills.set(skill.id, skill)
  }
  return [...skills.values()]
}
