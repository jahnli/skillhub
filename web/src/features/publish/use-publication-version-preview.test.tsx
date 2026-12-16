/** @vitest-environment jsdom */
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { skillPublicationApi } from '@/api/client'
import { usePublicationVersionPreview } from './use-publication-version-preview'

vi.mock('@/api/client', () => ({ skillPublicationApi: { previewVersion: vi.fn() } }))

const preview = vi.mocked(skillPublicationApi.previewVersion)
const defaults = { namespace: 'team-ai', name: 'demo-skill', versionBump: 'PATCH' as const, userId: 'alice', selectionKey: 'file-1', enabled: true }

function mount(initialProps = defaults) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderHook(props => usePublicationVersionPreview(props), {
    initialProps,
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
}

beforeEach(() => preview.mockReset())
afterEach(cleanup)

describe('publication version preview', () => {
  it('waits for the package, namespace and authenticated publisher', async () => {
    const { result, rerender } = mount({ ...defaults, name: '', namespace: '' })
    expect(result.current.fetchStatus).toBe('idle')
    expect(preview).not.toHaveBeenCalled()
    rerender({ ...defaults, userId: '' })
    expect(result.current.fetchStatus).toBe('idle')
    expect(preview).not.toHaveBeenCalled()
    preview.mockResolvedValue({ version: '1.0.0+20261209' })
    rerender(defaults)
    await waitFor(() => expect(result.current.data?.version).toBe('1.0.0+20261209'))
    expect(preview).toHaveBeenCalledWith('team-ai', 'demo-skill', 'PATCH')
  })

  it.each([
    { namespace: 'other-team' },
    { name: 'other-skill' },
    { userId: 'bob' },
    { selectionKey: 'file-2' },
    { skillId: 202 },
  ])('does not show late data from the previous selection: %j', async change => {
    let finishPrevious!: (value: { version: string }) => void
    preview.mockImplementationOnce(() => new Promise(resolve => { finishPrevious = resolve }))
    preview.mockResolvedValueOnce({ version: '2.0.0+20261209' })
    const { result, rerender } = mount()
    await waitFor(() => expect(preview).toHaveBeenCalledTimes(1))
    rerender({ ...defaults, ...change })
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(result.current.data?.version).toBe('2.0.0+20261209'))
    await act(async () => { finishPrevious({ version: '1.0.0+20261209' }) })
    expect(result.current.data?.version).toBe('2.0.0+20261209')
  })

  it('recalculates when compatibility changes and permits retry after failure', async () => {
    preview.mockResolvedValueOnce({ version: '1.0.1+20261209' })
    preview.mockRejectedValueOnce(new Error('unavailable'))
    preview.mockResolvedValueOnce({ version: '2.0.0+20261209' })
    const client = new QueryClient()
    const { result, rerender } = renderHook(props => usePublicationVersionPreview(props), {
      initialProps: { ...defaults, versionBump: 'PATCH' as 'PATCH' | 'MINOR' | 'MAJOR' },
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    })
    await waitFor(() => expect(result.current.data?.version).toBe('1.0.1+20261209'))
    rerender({ ...defaults, versionBump: 'MAJOR' })
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(result.current.isError).toBe(true))
    await act(async () => { await result.current.refetch() })
    await waitFor(() => expect(result.current.data?.version).toBe('2.0.0+20261209'))
    expect(preview).toHaveBeenLastCalledWith('team-ai', 'demo-skill', 'MAJOR')
  })
})
