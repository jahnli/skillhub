/** @vitest-environment jsdom */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminApi } from '@/api/client'
import { useDeleteAdminNamespace } from './use-admin-namespaces'

vi.mock('@/api/client', () => ({ adminApi: { deleteNamespace: vi.fn() } }))
afterEach(cleanup)

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const keys = {
    list: ['admin', 'namespaces', { page: 0 }],
    mine: ['namespaces', 'my'],
    publicList: ['namespaces', 'list'],
    detail: ['admin', 'namespaces', 'team-a'],
    members: ['admin', 'namespaces', 'team-a', 'members', { page: 0 }],
    portal: ['namespaces', 'team-a'],
    other: ['admin', 'namespaces', 'team-b'],
    unrelated: ['skills', 'search'],
  }
  for (const key of Object.values(keys)) client.setQueryData(key, { existing: true })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, keys, ...renderHook(() => useDeleteAdminNamespace(), { wrapper }) }
}

describe('admin namespace deletion cache handling', () => {
  it('removes deleted details/members and invalidates namespace consumers', async () => {
    vi.mocked(adminApi.deleteNamespace).mockResolvedValue(undefined)
    const { client, keys, result } = setup()
    await act(() => result.current.mutateAsync({ slug: 'team-a' }))
    expect(adminApi.deleteNamespace).toHaveBeenLastCalledWith('team-a')
    for (const key of [keys.detail, keys.members, keys.portal]) expect(client.getQueryData(key)).toBeUndefined()
    for (const key of [keys.list, keys.mine, keys.publicList, keys.other]) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
    expect(client.getQueryState(keys.unrelated)?.isInvalidated).toBe(false)
    client.clear()
  })

  it('preserves cached resources when the server rejects deletion', async () => {
    vi.mocked(adminApi.deleteNamespace).mockRejectedValue(new Error('has dependencies'))
    const { client, keys, result } = setup()
    await act(async () => { await expect(result.current.mutateAsync({ slug: 'team-a' })).rejects.toThrow('has dependencies') })
    await waitFor(() => expect(result.current.isError).toBe(true))
    for (const key of Object.values(keys)) {
      expect(client.getQueryData(key)).toEqual({ existing: true })
      expect(client.getQueryState(key)?.isInvalidated).toBe(false)
    }
    client.clear()
  })
})
