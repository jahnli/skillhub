import { useQuery } from '@tanstack/react-query'
import { skillPublicationApi } from '@/api/client'
import type { VersionBump } from '@/api/types'

export function usePublicationVersionPreview({ namespace, name, versionBump, userId, selectionKey, enabled }: {
  namespace: string
  name: string
  versionBump: VersionBump
  userId?: string
  selectionKey: string
  enabled: boolean
}) {
  return useQuery({
    queryKey: ['skill-publication-version-preview', userId, namespace, name, versionBump, selectionKey],
    queryFn: () => skillPublicationApi.previewVersion(namespace, name, versionBump),
    enabled: enabled && !!userId && !!namespace && !!name,
    retry: false,
    refetchOnWindowFocus: true,
    meta: { skipGlobalErrorHandler: true },
    staleTime: 0,
    gcTime: 0,
  })
}
