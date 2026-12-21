import { useQuery } from '@tanstack/react-query'
import { skillPublicationApi } from '@/api/client'
import type { VersionBump } from '@/api/types'

export function usePublicationVersionPreview({ namespace, name, versionBump, userId, skillId, selectionKey, enabled }: {
  namespace: string
  name: string
  versionBump: VersionBump
  userId?: string
  skillId?: number
  selectionKey: string
  enabled: boolean
}) {
  return useQuery({
    queryKey: ['skill-publication-version-preview', userId, namespace, name, versionBump, skillId, selectionKey],
    queryFn: () => skillId === undefined
      ? skillPublicationApi.previewVersion(namespace, name, versionBump)
      : skillPublicationApi.previewVersion(namespace, name, versionBump, skillId),
    enabled: enabled && !!userId && !!namespace && !!name,
    retry: false,
    refetchOnWindowFocus: true,
    meta: { skipGlobalErrorHandler: true },
    staleTime: 0,
    gcTime: 0,
  })
}
