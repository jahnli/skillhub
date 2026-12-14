import { afterEach, describe, expect, it, vi } from 'vitest'
import type { QueryClient, QueryClientConfig } from '@tanstack/react-query'
import { getAuthQueryOptions } from '@/features/auth/use-auth'
import { ApiError, handleApiError } from '@/shared/lib/api-error'

const app = vi.hoisted(() => ({} as { client: QueryClient }))
vi.mock(import('@tanstack/react-query'), async (importOriginal) => {
  const original = await importOriginal()
  return {
    ...original,
    QueryClient: class extends original.QueryClient {
      constructor(config?: QueryClientConfig) {
        super(config)
        app.client = this
      }
    },
  }
})

vi.mock('@tanstack/react-router', () => ({
  RouterProvider: () => null,
}))

vi.mock('@/shared/components/toaster', () => ({
  Toaster: () => null,
}))

vi.mock(import('@/shared/lib/api-error'), async (importOriginal) => ({
  ...await importOriginal(),
  handleApiError: vi.fn(),
}))

vi.mock('./router', () => ({
  router: {},
}))

import { App } from './providers'

describe('App', () => {
  afterEach(() => {
    app.client.clear()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
  })

  it('exports a named App component function', () => {
    expect(typeof App).toBe('function')
    expect(App.name).toBe('App')
  })

  it('leaves access errors to the skill page and forwards unhandled failures', async () => {
    const { client } = app
    const unauthorized = new ApiError('Unauthorized', 401)
    const forbidden = new ApiError('Forbidden', 403)
    const unavailable = new ApiError('Unavailable', 503)

    for (const error of [unauthorized, forbidden]) {
      await expect(client.fetchQuery({
        queryKey: ['skill', error.status], queryFn: () => Promise.reject(error), meta: { handleAccessErrorsLocally: true },
      })).rejects.toBe(error)
    }
    expect(handleApiError).not.toHaveBeenCalled()

    await expect(client.fetchQuery({
      queryKey: ['skill', 'local-503'], queryFn: () => Promise.reject(unavailable), meta: { handleAccessErrorsLocally: true },
    })).rejects.toBe(unavailable)
    await expect(client.fetchQuery({
      queryKey: ['other', '401'], queryFn: () => Promise.reject(unauthorized),
    })).rejects.toBe(unauthorized)
    await expect(client.fetchQuery({
      queryKey: ['other', '403'], queryFn: () => Promise.reject(forbidden),
    })).rejects.toBe(forbidden)
    expect(vi.mocked(handleApiError).mock.calls).toEqual([[unavailable], [unauthorized], [forbidden]])
  })

  it('treats the first anonymous check differently from an expired authenticated poll', async () => {
    const { client } = app
    const options = getAuthQueryOptions()
    const fetchMock = vi.fn().mockImplementation(async () => new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(client.fetchQuery(options)).resolves.toBeNull()
    expect(handleApiError).not.toHaveBeenCalled()

    client.setQueryData(options.queryKey, { userId: 'previous' })
    client.setQueryData(['profile', 'previous'], { name: 'private' })
    await expect(client.fetchQuery(options)).rejects.toMatchObject({ status: 401 })
    expect(handleApiError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ status: 401 }))
    expect(client.getQueryData(options.queryKey)).toBeNull()
    expect(client.getQueryData(['profile', 'previous'])).toBeUndefined()
    await expect(client.fetchQuery(options)).resolves.toBeNull()
    expect(handleApiError).toHaveBeenCalledOnce()
  })

  it('keeps the last authenticated user on outages and ignores a late 401 after manual logout', async () => {
    const { client } = app
    const options = getAuthQueryOptions()
    const user = { userId: 'previous' }
    client.setQueryData(options.queryKey, user)
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)
    for (const status of [0, 503]) {
      await expect(client.fetchQuery(options)).rejects.toMatchObject({ status })
      expect(client.getQueryData(options.queryKey)).toEqual(user)
    }
    vi.mocked(handleApiError).mockClear()
    const pending = client.fetchQuery(options)
    client.setQueryData(options.queryKey, null)
    await expect(pending).rejects.toMatchObject({ status: 401 })
    expect(handleApiError).not.toHaveBeenCalled()
  })
})
