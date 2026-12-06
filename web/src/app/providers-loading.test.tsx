// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { sitePresentationApi } from '@/api/site-presentation'
import { defaultSitePresentation, useSitePresentation } from '@/shared/hooks/use-site-presentation'
import { App } from './providers'

const state = vi.hoisted(() => ({ client: null as QueryClient | null }))
vi.mock('./router', () => ({ router: {} }))
vi.mock('@tanstack/react-router', () => ({ RouterProvider: function Page() {
  state.client = useQueryClient()
  const { settings } = useSitePresentation()
  const [page, setPage] = useState('Current page')
  return <><header>{settings.siteName ?? 'Default brand'}</header><h1>{page}</h1><button onClick={() => setPage('Next page')}>Navigate</button></>
} }))
vi.mock('@/shared/components/toaster', () => ({ Toaster: () => null }))
vi.mock('react-i18next', async original => ({ ...await original<typeof import('react-i18next')>(), useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/api/site-presentation', async original => ({ ...await original<typeof import('@/api/site-presentation')>(), sitePresentationApi: { get: vi.fn() } }))

afterEach(() => { cleanup(); state.client?.clear(); state.client = null; vi.clearAllMocks() })

describe('application presentation loading', () => {
  it('renders and keeps navigation interactive while configuration is pending, then applies it without remounting', async () => {
    let resolve!: (value: Awaited<ReturnType<typeof sitePresentationApi.get>>) => void
    vi.mocked(sitePresentationApi.get).mockReturnValue(new Promise(done => { resolve = done }))
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Current page' })).toBeTruthy()
    expect(screen.getByText('Default brand')).toBeTruthy()
    expect(screen.queryByText('common.loading')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }))
    expect(screen.getByRole('heading', { name: 'Next page' })).toBeTruthy()

    await act(async () => { resolve({ settings: { ...defaultSitePresentation(), siteName: 'Configured brand' }, version: 1 }) })
    expect(await screen.findByText('Configured brand')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Next page' })).toBeTruthy()
    expect(sitePresentationApi.get).toHaveBeenCalledTimes(1)
  })

  it('keeps pages available on configuration failure and during retry', async () => {
    vi.mocked(sitePresentationApi.get).mockRejectedValueOnce(new Error('Unavailable'))
    render(<App />)
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Current page' })).toBeTruthy()

    let resolve!: (value: Awaited<ReturnType<typeof sitePresentationApi.get>>) => void
    vi.mocked(sitePresentationApi.get).mockReturnValueOnce(new Promise(done => { resolve = done }))
    fireEvent.click(screen.getByRole('button', { name: 'sitePresentation.retry' }))
    await waitFor(() => expect(sitePresentationApi.get).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('heading', { name: 'Current page' })).toBeTruthy()
    expect(screen.queryByText('common.loading')).toBeNull()

    await act(async () => { resolve({ settings: defaultSitePresentation(), version: 1 }) })
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })
})
