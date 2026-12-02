import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/lib/api-error'
import { shouldFallbackToLegacyNamespaceList } from './use-namespace-queries'

/**
 * The pure logic (query key construction and shouldEnableNamespaceMemberCandidates)
 * is covered by query-keys.test.ts and skill-query-helpers.test.ts respectively.
 * Here we verify exports and fallback eligibility; namespace ordering and legacy
 * pagination are covered with a real QueryClient in use-my-namespaces-order.test.tsx.
 */
describe('use-namespace-queries exports', () => {
  it('exports all expected hook functions', async () => {
    const mod = await import('./use-namespace-queries')
    expect(typeof mod.useMyNamespaces).toBe('function')
    expect(typeof mod.useCreateNamespace).toBe('function')
    expect(typeof mod.useNamespaceDetail).toBe('function')
    expect(typeof mod.useNamespaceMembers).toBe('function')
    expect(typeof mod.useNamespaceMemberCandidates).toBe('function')
    expect(typeof mod.useAddNamespaceMember).toBe('function')
    expect(typeof mod.useUpdateNamespaceMemberRole).toBe('function')
    expect(typeof mod.useRemoveNamespaceMember).toBe('function')
    expect(typeof mod.useFreezeNamespace).toBe('function')
    expect(typeof mod.useUnfreezeNamespace).toBe('function')
    expect(typeof mod.useArchiveNamespace).toBe('function')
    expect(typeof mod.useRestoreNamespace).toBe('function')
  })

  it('falls back to the legacy list only when the paginated endpoint is absent', () => {
    expect(shouldFallbackToLegacyNamespaceList(new ApiError('not found', 404))).toBe(true)
    expect(shouldFallbackToLegacyNamespaceList(new ApiError('unauthorized', 401))).toBe(false)
    expect(shouldFallbackToLegacyNamespaceList(new ApiError('server error', 500))).toBe(false)
    expect(shouldFallbackToLegacyNamespaceList(new TypeError('network error'))).toBe(false)
  })
})
