import { useQueries } from '@tanstack/react-query'
import { meApi } from '@/api/client'

/** Totals share the list's search scope, without its selected status or page. */
export function useMySkillCounts(
  filters: readonly string[],
  { userId, q, namespace }: { userId?: string; q?: string; namespace?: string },
) {
  const queries = useQueries({
    queries: filters.map(filter => {
      const params = { page: 0, size: 1, filter: filter === 'ALL' ? undefined : filter, q, namespace }
      return {
        queryKey: ['skills', 'my', 'filter-count', userId, params],
        queryFn: async () => (await meApi.getSkills(params)).total,
        enabled: Boolean(userId),
        staleTime: 15_000,
        retry: false,
      }
    }),
  })

  return Object.fromEntries<number | undefined>(filters.map((filter, index) => [
    filter, queries[index].isError ? undefined : queries[index].data,
  ]))
}
