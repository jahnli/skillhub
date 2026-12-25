// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authApi } from '@/api/client'
import {
  CASDOOR_SILENT_CALLBACK_MESSAGE,
  CASDOOR_SILENT_CALLBACK_PATH,
} from './casdoor-silent-login'

vi.mock('@/api/client', () => ({
  authApi: {
    getMe: vi.fn(),
    getProviders: vi.fn(),
  },
}))

vi.mock('@/shared/lib/base-path', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/lib/base-path')>()
  return {
    ...original,
    toRouterPath: (pathname: string) => pathname,
    withBasePath: (pathname: string) => pathname,
  }
})

const user = { userId: 'employee', displayName: 'Employee', platformRoles: [] }

async function loadModule() {
  vi.resetModules()
  return import('./casdoor-silent-login')
}

function setLocation(path: string) {
  window.history.replaceState(null, '', path)
}

describe('Casdoor silent login', () => {
  beforeEach(() => {
    setLocation('/login')
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.mocked(authApi.getMe).mockReset()
    vi.mocked(authApi.getProviders).mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.querySelectorAll('iframe').forEach((iframe) => iframe.remove())
  })

  it.each([
    '/oauth2/authorization/oidc',
    '/login/organization-confirmation',
    '/access-denied',
    '/pending-approval',
    '/device',
    '/cli/auth',
    '/reset-password',
    '/setup',
    '/enterprise-setup?token=example',
    CASDOOR_SILENT_CALLBACK_PATH,
  ])('does not probe on %s', async (path) => {
    setLocation(path)
    const { tryCasdoorSilentLogin } = await loadModule()

    await expect(tryCasdoorSilentLogin(`${window.location.origin}${path}`)).resolves.toBeNull()
    expect(authApi.getMe).not.toHaveBeenCalled()
    expect(authApi.getProviders).not.toHaveBeenCalled()
  })

  it.each([
    '/login?organization=acme',
    '/login?reason=enterpriseDiscovery',
    '/login?reason=accountDisabled',
    '/login?oauthFailure=unknown',
    '/login?oauthFailure=8caf7948-ef02-42b1-9579-b740b5427c1d&returnTo=%2Fskills',
    '/login?enterpriseError=unavailable',
    '/login?enterpriseResume=cancelled',
  ])('leaves enterprise and recovery login at %s untouched', async (path) => {
    setLocation(path)
    const { tryCasdoorSilentLogin } = await loadModule()

    await expect(tryCasdoorSilentLogin(`${window.location.origin}${path}`)).resolves.toBeNull()
    expect(authApi.getMe).not.toHaveBeenCalled()
  })

  it('uses an existing SkillHub session without creating an iframe', async () => {
    vi.mocked(authApi.getMe).mockResolvedValue(user)
    const { tryCasdoorSilentLogin } = await loadModule()

    await expect(tryCasdoorSilentLogin(`${window.location.origin}/login`)).resolves.toEqual(user)
    expect(authApi.getProviders).not.toHaveBeenCalled()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it.each([0, 10_500])('confirms the session when the iframe returns after %i ms', async (delay) => {
    vi.useFakeTimers()
    let attempt = ''
    vi.mocked(authApi.getMe)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(user)
    vi.mocked(authApi.getProviders).mockImplementation(async (returnTo) => {
      attempt = new URL(returnTo!, window.location.origin).searchParams.get('attempt') ?? ''
      return [{
        id: 'oidc',
        name: 'Casdoor',
        silentSignIn: true,
        authorizationUrl: `/oauth2/authorization/oidc?returnTo=${encodeURIComponent(returnTo!)}`,
      }]
    })
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin(`${window.location.origin}/login`)

    await vi.waitFor(() => expect(document.querySelector('iframe')).not.toBeNull())
    const iframe = document.querySelector('iframe')!
    await vi.advanceTimersByTimeAsync(delay)
    expect(iframe.isConnected).toBe(true)
    expect(iframe.src).toContain('silent=true')
    expect(new URL(iframe.src).searchParams.get('returnTo')).toContain(CASDOOR_SILENT_CALLBACK_PATH)

    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin,
      source: iframe.contentWindow,
      data: {
        type: CASDOOR_SILENT_CALLBACK_MESSAGE,
        attempt,
        authenticated: true,
      },
    }))

    await expect(result).resolves.toEqual(user)
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('ends silently when the callback reports no authenticated session', async () => {
    let attempt = ''
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockImplementation(async (returnTo) => {
      attempt = new URL(returnTo!, window.location.origin).searchParams.get('attempt') ?? ''
      return [{ id: 'oidc', name: 'Casdoor', silentSignIn: true, authorizationUrl: '/oauth2/authorization/oidc' }]
    })
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin(`${window.location.origin}/skills`)

    await vi.waitFor(() => expect(document.querySelector('iframe')).not.toBeNull())
    const iframe = document.querySelector('iframe')!
    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin,
      source: iframe.contentWindow,
      data: { type: CASDOOR_SILENT_CALLBACK_MESSAGE, attempt, authenticated: false },
    }))

    await expect(result).resolves.toBeNull()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it.each(['expired', 'federated'] as const)('skips just the first document after %s logout', async (kind) => {
    await loadModule()
    const preference = await import('@/shared/lib/casdoor-silent-preference')
    if (kind === 'federated') preference.suppressCasdoorSilentLogin()
    preference.skipCasdoorLoginOnReturn(kind)
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockResolvedValue([])

    const landing = await loadModule()
    await landing.tryCasdoorSilentLogin()
    expect(authApi.getProviders).not.toHaveBeenCalled()
    expect(window.sessionStorage.length).toBe(0)
    const refreshed = await loadModule()
    await refreshed.tryCasdoorSilentLogin()
    expect(authApi.getProviders).toHaveBeenCalledOnce()
  })

  it('keeps local-only logout across expiry in a second tab and later reloads', async () => {
    await loadModule()
    const preference = await import('@/shared/lib/casdoor-silent-preference')
    preference.suppressCasdoorSilentLogin()
    preference.skipCasdoorLoginOnReturn('expired')
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    for (let i = 0; i < 2; i++) await (await loadModule()).tryCasdoorSilentLogin()
    expect(authApi.getProviders).not.toHaveBeenCalled()
  })

  it('does not probe after an explicit logout and resumes only after a session is observed', async () => {
    const { tryCasdoorSilentLogin } = await loadModule()
    const preference = await import('@/shared/lib/casdoor-silent-preference')
    preference.suppressCasdoorSilentLogin()
    vi.mocked(authApi.getMe).mockResolvedValueOnce(null)

    await expect(tryCasdoorSilentLogin(`${window.location.origin}/login`)).resolves.toBeNull()
    expect(authApi.getProviders).not.toHaveBeenCalled()

    vi.resetModules()
    const nextModule = await import('./casdoor-silent-login')
    const nextPreference = await import('@/shared/lib/casdoor-silent-preference')
    vi.mocked(authApi.getMe).mockResolvedValueOnce(user)
    await expect(nextModule.tryCasdoorSilentLogin(`${window.location.origin}/login`)).resolves.toEqual(user)
    expect(nextPreference.isCasdoorSilentLoginSuppressed()).toBe(false)
  })

  it('tries at most once per document, including failures', async () => {
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockResolvedValue([])
    const { tryCasdoorSilentLogin } = await loadModule()

    await expect(tryCasdoorSilentLogin(`${window.location.origin}/login`)).resolves.toBeNull()
    await expect(tryCasdoorSilentLogin(`${window.location.origin}/login`)).resolves.toBeNull()
    expect(authApi.getProviders).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('posts the callback result without waiting for /me on explicit failure (failed=%s)', async (failed) => {
    setLocation(`${CASDOOR_SILENT_CALLBACK_PATH}?attempt=callback-attempt${failed ? '&failed=true' : ''}`)
    const postMessage = vi.fn()
    const originalParent = window.parent
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: { postMessage },
    })
    vi.mocked(authApi.getMe).mockResolvedValue(user)

    try {
      const { postCasdoorSilentResult } = await loadModule()
      await expect(postCasdoorSilentResult()).resolves.toBe(!failed)
      expect(authApi.getMe).toHaveBeenCalledTimes(failed ? 0 : 1)
      expect(postMessage).toHaveBeenCalledExactlyOnceWith(
        {
          type: CASDOOR_SILENT_CALLBACK_MESSAGE,
          attempt: 'callback-attempt',
          authenticated: !failed,
        },
        window.location.origin,
      )
      expect(window.location.pathname).toBe(CASDOOR_SILENT_CALLBACK_PATH)
      expect(window.location.search).toBe('')
    } finally {
      Object.defineProperty(window, 'parent', {
        configurable: true,
        value: originalParent,
      })
    }
  })

  it('limits waiting for another tab without starting a second authorization', async () => {
    vi.useFakeTimers()
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    const request = vi.fn((_name: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
    )
    vi.stubGlobal('navigator', { locks: { request } })
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin()
    await vi.advanceTimersByTimeAsync(8_000)
    expect(request).toHaveBeenCalledOnce()
    await expect(result).resolves.toBeNull()
    expect(authApi.getProviders).not.toHaveBeenCalled()
  })

  it('gives the iframe its full timeout after waiting for another tab', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { locks: {
      request: (_name: string, _options: unknown, run: () => Promise<unknown>) =>
        new Promise(resolve => window.setTimeout(() => resolve(run()), 7_000)),
    } })
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockResolvedValue([
      { id: 'oidc', name: 'Casdoor', silentSignIn: true, authorizationUrl: '/oauth2/authorization/oidc' },
    ])
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin()
    await vi.advanceTimersByTimeAsync(26_999)
    expect(document.querySelector('iframe')).not.toBeNull()
    await vi.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBeNull()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('stops waiting if an expired session sends the frame to the same-origin failure page', async () => {
    vi.useFakeTimers()
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockResolvedValue([
      { id: 'oidc', name: 'Casdoor', silentSignIn: true, authorizationUrl: '/oauth2/authorization/oidc' },
    ])
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin()
    await vi.waitFor(() => expect(document.querySelector('iframe')).not.toBeNull())
    const iframe = document.querySelector('iframe')!
    iframe.src = '/login?oauthFailure=unknown'
    iframe.dispatchEvent(new Event('load'))
    expect(iframe.isConnected).toBe(false)
    await expect(result).resolves.toBeNull()
  })

  it('ends a hanging iframe attempt on timeout', async () => {
    vi.useFakeTimers()
    vi.mocked(authApi.getMe).mockResolvedValue(null)
    vi.mocked(authApi.getProviders).mockResolvedValue([
      { id: 'oidc', name: 'Casdoor', silentSignIn: true, authorizationUrl: '/oauth2/authorization/oidc' },
    ])
    const { tryCasdoorSilentLogin } = await loadModule()
    const result = tryCasdoorSilentLogin(`${window.location.origin}/login`)

    await vi.waitFor(() => expect(document.querySelector('iframe')).not.toBeNull())
    await vi.advanceTimersByTimeAsync(20_000)
    await expect(result).resolves.toBeNull()
    expect(document.querySelector('iframe')).toBeNull()
  })
})
