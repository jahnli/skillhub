// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { authApi } from '@/api/client'
import { UserMenu } from './user-menu'

vi.mock('@/api/client', () => ({ authApi: { logoutWithProvider: vi.fn() } }))
vi.mock('@/shared/lib/api-error', () => ({ handleApiError: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <>{children}</> }))
vi.mock('@/shared/lib/base-path', () => ({ withBasePath: (path: string) => `/skills${path}` }))

const client = new QueryClient()

afterEach(() => {
  cleanup()
  client.clear()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('UserMenu sign out', () => {
  it.each([
    [null, '/skills/login'],
    ['https://sso.example.com/logout', 'https://sso.example.com/logout'],
  ] as const)('clears the session and follows the correct destination for %s', async (providerUrl, expected) => {
    const user = { displayName: 'Member' }
    client.setQueryData(['auth', 'me'], user)
    client.setQueryData(['profile', 'member'], user)
    vi.mocked(authApi.logoutWithProvider).mockResolvedValue(providerUrl)
    render(<QueryClientProvider client={client}><UserMenu user={user} /></QueryClientProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Member' }))
    const location = { href: '/skills/dashboard' }
    vi.stubGlobal('window', Object.create(window, { location: { value: location } }))
    fireEvent.click(screen.getByRole('button', { name: 'user.menu.logout' }))
    await waitFor(() => expect(location.href).toBe(expected))
    expect(authApi.logoutWithProvider).toHaveBeenCalledOnce()
    expect(client.getQueryData(['auth', 'me'])).toBeNull()
    expect(client.getQueryData(['profile', 'member'])).toBeUndefined()
  })
})
