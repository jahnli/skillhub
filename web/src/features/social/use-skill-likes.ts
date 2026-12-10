import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchJson, getCsrfHeaders, WEB_API_PREFIX } from '@/api/client'
import type { components } from '@/api/generated/schema'

export type SkillLikeSummary = components['schemas']['SkillLikeSummaryResponse']
export type SkillLikeUser = components['schemas']['SkillLikeUserResponse']
type SkillLikePage = components['schemas']['PageResponseSkillLikeUserResponse']

export function skillLikesKey(skillId: number, userId?: string | null) {
  return ['skill-likes', skillId, userId ?? null] as const
}

export function useSkillLikes(skillId: number, userId?: string | null, enabled = true) {
  return useQuery({
    queryKey: [...skillLikesKey(skillId, userId), 'summary'],
    queryFn: ({ signal }) => fetchJson<SkillLikeSummary>(`${WEB_API_PREFIX}/skills/${skillId}/likes`, { signal }),
    enabled: enabled && skillId > 0,
    meta: { skipGlobalErrorHandler: true },
  })
}

export function useSkillLikeUsers(skillId: number, userId: string | null | undefined, page: number, enabled: boolean) {
  return useQuery({
    queryKey: [...skillLikesKey(skillId, userId), 'users', page],
    queryFn: () => fetchJson<SkillLikePage>(`${WEB_API_PREFIX}/skills/${skillId}/likes/users?page=${page}&size=20`),
    enabled: enabled && skillId > 0,
    meta: { skipGlobalErrorHandler: true },
  })
}

export function useSetSkillLike(skillId: number, userId?: string | null) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (liked: boolean) => fetchJson<void>(`${WEB_API_PREFIX}/skills/${skillId}/like`, {
      method: liked ? 'PUT' : 'DELETE',
      headers: getCsrfHeaders(),
    }),
    onMutate: async () => {
      const queryKey = skillLikesKey(skillId, userId)
      const summaryKey = [...queryKey, 'summary'] as const
      await client.cancelQueries({ queryKey: summaryKey, exact: true })
      return { queryKey, summaryKey }
    },
    onSuccess: async (_, liked, context) => {
      // Stop reads started before/during the write from restoring an older state.
      await client.cancelQueries({ queryKey: context.summaryKey, exact: true })
      client.setQueryData<SkillLikeSummary>(context.summaryKey, current => current && ({
        ...current,
        liked,
        total: Math.max(0, (current.total ?? 0) + (Number(liked) - Number(current.liked ?? false))),
      }))
      // The write is confirmed. Reconcile counts and avatars without locking the button.
      void client.invalidateQueries({ queryKey: context.queryKey })
    },
    meta: { skipGlobalErrorHandler: true },
  })
}
