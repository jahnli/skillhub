/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { meApi } from '@/api/client'
import { clearSessionScopedQueries } from '@/features/notification/notification-session'
import { useMySkillCounts } from './use-my-skill-counts'

vi.mock('@/api/client', () => ({ meApi: { getSkills: vi.fn() } }))

const clients: QueryClient[] = []
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  clients.push(client)
  return {
    client,
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  }
}

function page(total: number) { return { items: [], total, page: 0, size: 1 } }
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => vi.mocked(meApi.getSkills).mockReset())
afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0 })

describe('useMySkillCounts', () => {
  it('uses full server totals and sends only the visible filters in the same search scope', async () => {
    vi.mocked(meApi.getSkills).mockImplementation(async params => page(params?.filter === 'PUBLISHED' ? 0 : 37))
    const { wrapper } = setup()
    const { result } = renderHook(() => useMySkillCounts(['ALL', 'PUBLISHED'], { userId: 'owner', q: 'agent', namespace: 'team' }), { wrapper })
    await waitFor(() => expect(result.current).toEqual({ ALL: 37, PUBLISHED: 0 }))
    expect(meApi.getSkills).toHaveBeenCalledTimes(2)
    expect(meApi.getSkills).toHaveBeenCalledWith({ page: 0, size: 1, filter: undefined, q: 'agent', namespace: 'team' })
    expect(meApi.getSkills).toHaveBeenCalledWith({ page: 0, size: 1, filter: 'PUBLISHED', q: 'agent', namespace: 'team' })
  })

  it('drops old-scope counts immediately and ignores late search responses', async () => {
    const old = deferred<ReturnType<typeof page>>()
    const next = deferred<ReturnType<typeof page>>()
    vi.mocked(meApi.getSkills).mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
    const { wrapper } = setup()
    const hook = renderHook(scope => useMySkillCounts(['ALL'], scope), {
      wrapper, initialProps: { userId: 'owner', q: 'old', namespace: 'team-a' },
    })
    hook.rerender({ userId: 'owner', q: 'new', namespace: 'team-b' })
    expect(hook.result.current.ALL).toBeUndefined()
    await act(async () => { next.resolve(page(3)) })
    await waitFor(() => expect(hook.result.current.ALL).toBe(3))
    await act(async () => { old.resolve(page(99)) })
    expect(hook.result.current.ALL).toBe(3)
    expect(meApi.getSkills).toHaveBeenLastCalledWith({ page: 0, size: 1, filter: undefined, q: 'new', namespace: 'team-b' })
  })

  it('keeps previous identity responses out of the next user’s badges', async () => {
    const old = deferred<ReturnType<typeof page>>()
    vi.mocked(meApi.getSkills).mockReturnValueOnce(old.promise).mockResolvedValueOnce(page(2))
    const { wrapper } = setup()
    const hook = renderHook(({ userId }) => useMySkillCounts(['ALL'], { userId }), { wrapper, initialProps: { userId: 'user-a' } })
    hook.rerender({ userId: 'user-b' })
    expect(hook.result.current.ALL).toBeUndefined()
    await waitFor(() => expect(hook.result.current.ALL).toBe(2))
    await act(async () => { old.resolve(page(81)) })
    expect(hook.result.current.ALL).toBe(2)
  })

  it('refreshes with existing lifecycle invalidation and participates in session cleanup', async () => {
    vi.mocked(meApi.getSkills).mockResolvedValueOnce(page(2)).mockResolvedValueOnce(page(1))
    const { wrapper, client } = setup()
    const hook = renderHook(() => useMySkillCounts(['PUBLISHED'], { userId: 'owner' }), { wrapper })
    await waitFor(() => expect(hook.result.current.PUBLISHED).toBe(2))
    await act(async () => { await client.invalidateQueries({ queryKey: ['skills', 'my'] }) })
    await waitFor(() => expect(hook.result.current.PUBLISHED).toBe(1))
    hook.unmount()
    clearSessionScopedQueries(client)
    expect(client.getQueryCache().findAll({ queryKey: ['skills', 'my'] })).toHaveLength(0)
  })

  it('hides failed counts including stale totals after a refresh failure', async () => {
    vi.mocked(meApi.getSkills).mockResolvedValueOnce(page(4)).mockRejectedValueOnce(new Error('offline'))
    const { wrapper, client } = setup()
    const hook = renderHook(() => useMySkillCounts(['ALL'], { userId: 'owner' }), { wrapper })
    await waitFor(() => expect(hook.result.current.ALL).toBe(4))
    await act(async () => { await client.invalidateQueries({ queryKey: ['skills', 'my'] }) })
    await waitFor(() => expect(hook.result.current.ALL).toBeUndefined())
    expect(meApi.getSkills).toHaveBeenCalledTimes(2)
  })

  it('does not request counts without an authenticated user', () => {
    const { wrapper } = setup()
    const { result } = renderHook(() => useMySkillCounts(['ALL'], {}), { wrapper })
    expect(result.current.ALL).toBeUndefined()
    expect(meApi.getSkills).not.toHaveBeenCalled()
  })
})
