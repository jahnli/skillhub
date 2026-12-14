import { type QueryFunctionContext, useQuery } from '@tanstack/react-query'
import { authApi } from '@/api/client'
import type { User } from '@/api/types'

/**
 * Auth session hook used throughout the app.
 *
 * It polls and refetches the current user aggressively enough to keep role-based UI and protected
 * routes aligned with the latest server session state.
 */
export function getAuthQueryOptions(enabled = true) {
  return {
    queryKey: ['auth', 'me'] as const,
    // Only a previously authenticated query can expire. Preserve the 401
    // reason for the global handler while keeping anonymous visits ordinary.
    queryFn: ({ client, queryKey }: QueryFunctionContext) => authApi.getMe({
      rejectUnauthorized: Boolean(client.getQueryData(queryKey)),
    }),
    retry: false,
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 60_000,
  }
}

export function useAuth(enabled = true) {
  const { data: user, isLoading, error } = useQuery<User | null>(getAuthQueryOptions(enabled))

  return {
    user: user ?? null,
    isLoading,
    isAuthenticated: !!user,
    hasRole: (role: string) => user?.platformRoles?.includes(role) ?? false,
    error,
  }
}
