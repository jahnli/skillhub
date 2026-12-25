import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { handoverApi, type HandoverKind, type HandoverPageQuery, type StartHandoverInput } from '@/api/handover'

const HANDOVER_KEY = ['handover'] as const
const RECIPIENTS_KEY = [...HANDOVER_KEY, 'recipients'] as const

export function useHandoverRecipients(skillId: number | undefined, keyword: string, page: number, enabled: boolean, kind?: HandoverKind) {
  return useQuery({
    queryKey: [...RECIPIENTS_KEY, skillId, kind, keyword, page],
    queryFn: ({ signal }) => handoverApi.searchRecipients(skillId as number, { kind, q: keyword, page, size: 20 }, signal),
    enabled: enabled && skillId != null,
    staleTime: 10_000,
  })
}

export function useReceivedHandoverRequests(query: HandoverPageQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [...HANDOVER_KEY, 'received', query.page ?? 0, query.size ?? 20],
    queryFn: () => handoverApi.received(query),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useSentHandoverRequests(query: HandoverPageQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [...HANDOVER_KEY, 'sent', query.page ?? 0, query.size ?? 20],
    queryFn: () => handoverApi.sent(query),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useHandoverCapabilities(skillId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...HANDOVER_KEY, 'capabilities', skillId],
    queryFn: () => handoverApi.capabilities(skillId as number),
    enabled: enabled && skillId != null,
  })
}

export function useSkillHandoverRequest(skillId: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...HANDOVER_KEY, 'skill', skillId],
    queryFn: () => handoverApi.forSkill(skillId as number),
    enabled: enabled && skillId != null,
  })
}

/** Every decision changes the request list, the Skill and the My Skills cards. */
export function useHandoverInvalidation() {
  const queryClient = useQueryClient()
  return () => Promise.all([
    // The former owner may no longer list recipients. Refresh only when the picker is opened again.
    queryClient.invalidateQueries({ queryKey: RECIPIENTS_KEY, refetchType: 'none' }),
    queryClient.invalidateQueries({ queryKey: HANDOVER_KEY, predicate: query => query.queryKey[1] !== 'recipients' }),
    queryClient.invalidateQueries({ queryKey: ['skills'] }),
    queryClient.invalidateQueries({ queryKey: ['skill'] }),
    queryClient.invalidateQueries({ queryKey: ['my-skills'] }),
    queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  ])
}

export function useStartHandover() {
  const queryClient = useQueryClient()
  const invalidate = useHandoverInvalidation()
  return useMutation({
    onMutate: ({ skillId }) => queryClient.cancelQueries({ queryKey: [...RECIPIENTS_KEY, skillId] }),
    mutationFn: async ({ kind, ...input }: StartHandoverInput) => {
      if (kind === 'TRANSFER') await handoverApi.transfer(input)
      else await handoverApi.start({ ...input, kind })
    },
    meta: { skipGlobalErrorHandler: true },
    onSuccess: () => {
      // Close the dialog on write success without waiting for unrelated list refreshes.
      void invalidate()
    },
  })
}

export function useAcceptHandover() {
  const invalidate = useHandoverInvalidation()
  return useMutation({
    mutationFn: (id: number) => handoverApi.accept(id),
    meta: { skipGlobalErrorHandler: true },
    onSuccess: invalidate,
  })
}

export function useRejectHandover() {
  const invalidate = useHandoverInvalidation()
  return useMutation({
    mutationFn: ({ id, note }: { id: number; note?: string }) => handoverApi.reject(id, note),
    meta: { skipGlobalErrorHandler: true },
    onSuccess: invalidate,
  })
}

export function useCancelHandover() {
  const invalidate = useHandoverInvalidation()
  return useMutation({
    mutationFn: (id: number) => handoverApi.cancel(id),
    meta: { skipGlobalErrorHandler: true },
    onSuccess: invalidate,
  })
}
