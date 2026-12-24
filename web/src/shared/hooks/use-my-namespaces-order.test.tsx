// @vitest-environment jsdom
import { createElement, type ReactNode } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { namespaceApi } from '@/api/client'
import type { ManagedNamespace } from '@/api/types'
import { ApiError } from '@/shared/lib/api-error'
import { useMyNamespacesPage, useUpdateNamespaceUploadVisibilities } from './use-namespace-queries'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function namespace(id: number, slug: string, type: 'GLOBAL' | 'TEAM' = 'TEAM'): ManagedNamespace {
  return { id, slug, type, displayName: slug, status: 'ACTIVE', createdAt: '2026-12-02T00:00:00Z',
    immutable: type === 'GLOBAL', canFreeze: false, canUnfreeze: false, canArchive: false,
    canRestore: false, canDelete: false }
}

function wrapper(client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })) {
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children)
}

it('immediately updates the upload choices without replacing membership or other namespaces', async () => {
  const client = new QueryClient()
  const team = { ...namespace(1, 'team'), canFreeze: true }
  const other = namespace(2, 'other')
  client.setQueryData(['namespaces', 'my'], [team, other])
  const response = { ...namespace(1, 'team'), uploadVisibilities: ['PUBLIC'] } satisfies ManagedNamespace
  const save = vi.spyOn(namespaceApi, 'updateUploadVisibilities').mockResolvedValue(response)
  const { result } = renderHook(() => useUpdateNamespaceUploadVisibilities(), { wrapper: wrapper(client) })
  await act(async () => { await result.current.mutateAsync({ slug: 'team', uploadVisibilities: ['PUBLIC'] }) })
  expect(save).toHaveBeenCalledWith('team', { uploadVisibilities: ['PUBLIC'] })
  expect(client.getQueryData(['namespaces', 'team'])).toEqual(response)
  expect(client.getQueryData(['namespaces', 'my'])).toEqual([{ ...team, uploadVisibilities: ['PUBLIC'] }, other])
  client.clear()
})

describe('my namespace ordering', () => {
  it('puts the public namespace first without mutating the API response or reordering teams', async () => {
    const items = [namespace(1, 'hr'), namespace(2, 'semi', 'GLOBAL'), namespace(3, 'zeta')]
    vi.spyOn(namespaceApi, 'listMinePage').mockResolvedValue({ items, total: 3, page: 0, size: 10 })
    const { result } = renderHook(() => useMyNamespacesPage(), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.items.map(item => item.slug)).toEqual(['semi', 'hr', 'zeta'])
    expect(items.map(item => item.slug)).toEqual(['hr', 'semi', 'zeta'])
  })

  it('sorts the legacy response before slicing so the public namespace stays on the first page', async () => {
    vi.spyOn(namespaceApi, 'listMinePage').mockRejectedValue(new ApiError('not found', 404))
    vi.spyOn(namespaceApi, 'listMine').mockResolvedValue([
      namespace(1, 'alpha'), namespace(2, 'hr'), namespace(3, 'semi', 'GLOBAL'), namespace(4, 'zeta'),
    ])
    const { result, rerender } = renderHook(({ page }) => useMyNamespacesPage({ page, size: 2 }),
      { initialProps: { page: 0 }, wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.items.map(item => item.slug)).toEqual(['semi', 'alpha'])
    expect(result.current.data?.total).toBe(4)

    act(() => rerender({ page: 1 }))
    await waitFor(() => expect(result.current.data?.page).toBe(1))
    expect(result.current.data?.items.map(item => item.slug)).toEqual(['hr', 'zeta'])
    expect(result.current.data?.total).toBe(4)
  })
})
