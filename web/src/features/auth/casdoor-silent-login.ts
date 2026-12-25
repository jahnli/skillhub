import type { User } from '@/api/types'
import { authApi } from '@/api/client'
import { toRouterPath, withBasePath } from '@/shared/lib/base-path'
import {
  isCasdoorSilentLoginSuppressed,
  resumeCasdoorSilentLogin,
} from '@/shared/lib/casdoor-silent-preference'
import { parseOAuthFailure } from './oauth-login-failure'

export const CASDOOR_SILENT_CALLBACK_MESSAGE = 'skillhub:casdoor-silent-callback'
export const CASDOOR_SILENT_CALLBACK_PATH = '/auth/casdoor/silent-callback'

const LOCK_WAIT_TIMEOUT_MS = 8_000
// The iframe also waits for Spring to exchange the code, load the profile and
// establish the local session before the same-origin callback can answer.
const AUTHORIZATION_TIMEOUT_MS = 20_000
const LOCAL_CHECK_TIMEOUT_MS = 2_000
const PROVIDER_LOOKUP_TIMEOUT_MS = 2_000
const CALLBACK_CHECK_TIMEOUT_MS = 5_000
const LOCK_NAME = 'skillhub:casdoor-silent-login'

const EXCLUDED_PATH = /^\/(?:api|oauth2|login\/oauth2|device|cli|reset-password|pending-approval|access-denied|register|setup|enterprise-setup)(?:\/|$)/i

interface SilentCallbackMessage {
  type: typeof CASDOOR_SILENT_CALLBACK_MESSAGE
  attempt: string
  authenticated: boolean
}

type LockManagerLike = {
  request<T>(
    name: string,
    options: { signal?: AbortSignal },
    callback: () => Promise<T>,
  ): Promise<T>
}

let probePromise: Promise<User | null> | undefined

export function isCasdoorSilentCallbackPath(pathname = window.location.pathname): boolean {
  return toRouterPath(pathname) === CASDOOR_SILENT_CALLBACK_PATH
}

export function isCasdoorSilentCallbackFrame(): boolean {
  return window.parent !== window && isCasdoorSilentCallbackPath()
}

export async function postCasdoorSilentResult(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search)
  const attempt = params.get('attempt') ?? ''
  const user = params.get('failed') === 'true'
    ? null
    : await authApi.getMe({ timeoutMs: CALLBACK_CHECK_TIMEOUT_MS }).catch(() => null)

  if (window.parent !== window) {
    const message: SilentCallbackMessage = {
      type: CASDOOR_SILENT_CALLBACK_MESSAGE,
      attempt,
      authenticated: Boolean(user),
    }
    window.parent.postMessage(message, window.location.origin)
  }

  window.history.replaceState(window.history.state, '', withBasePath(CASDOOR_SILENT_CALLBACK_PATH))
  return Boolean(user)
}

function isAutomaticLoginAllowed(locationHref: string): boolean {
  if (window.parent !== window) return false

  try {
    const url = new URL(locationHref, window.location.origin)
    const path = toRouterPath(url.pathname)
    if (path === CASDOOR_SILENT_CALLBACK_PATH || EXCLUDED_PATH.test(path)) return false
    if (path.startsWith('/login/organization-confirmation')) return false
    if (path === '/login' && (
      url.searchParams.has('organization')
      || url.searchParams.get('reason') === 'enterpriseDiscovery'
      || url.searchParams.get('reason') === 'accountDisabled'
      || parseOAuthFailure(url.searchParams.get('oauthFailure'))
      || url.searchParams.has('enterpriseError')
      || url.searchParams.has('enterpriseResume')
    )) return false
    return true
  } catch {
    return false
  }
}

async function currentUser(): Promise<User | null> {
  return authApi.getMe({ timeoutMs: LOCAL_CHECK_TIMEOUT_MS }).catch(() => null)
}

function createAttempt(): string {
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function receiveCallback(
  authorizationUrl: string,
  attempt: string,
  signal: AbortSignal,
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }

    const iframe = document.createElement('iframe')
    iframe.hidden = true
    iframe.tabIndex = -1
    iframe.setAttribute('aria-hidden', 'true')
    iframe.referrerPolicy = 'no-referrer'
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms')

    const cleanup = () => {
      iframe.removeEventListener('load', onLoad)
      window.removeEventListener('message', onMessage)
      signal.removeEventListener('abort', onAbort)
      iframe.remove()
    }
    const onAbort = () => {
      cleanup()
      reject(signal.reason)
    }
    // If the server session expired, Spring has lost the callback attempt. A same-origin
    // failure page can only cancel this frame. Success still requires the matching message.
    const onLoad = () => {
      const location = iframe.contentDocument?.location
      if (location?.origin !== window.location.origin || toRouterPath(location.pathname) !== '/login') return
      if (!parseOAuthFailure(new URLSearchParams(location.search).get('oauthFailure'))) return
      cleanup()
      resolve(false)
    }
    const onMessage = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin
        || event.source !== iframe.contentWindow
        || !event.data
        || typeof event.data !== 'object'
      ) return

      const message = event.data as Partial<SilentCallbackMessage>
      if (
        message.type !== CASDOOR_SILENT_CALLBACK_MESSAGE
        || message.attempt !== attempt
        || typeof message.authenticated !== 'boolean'
      ) return

      cleanup()
      resolve(message.authenticated)
    }

    iframe.addEventListener('load', onLoad)
    window.addEventListener('message', onMessage)
    signal.addEventListener('abort', onAbort, { once: true })
    iframe.src = authorizationUrl
    document.body.appendChild(iframe)
  })
}

async function runSilentLogin(): Promise<User | null> {
  const existing = await currentUser()
  if (existing) {
    resumeCasdoorSilentLogin()
    return existing
  }
  if (isCasdoorSilentLoginSuppressed()) return null

  const controller = new AbortController()
  let lockTimeout: number | undefined
  const attempt = createAttempt()
  const callbackPath = `${CASDOOR_SILENT_CALLBACK_PATH}?attempt=${encodeURIComponent(attempt)}`

  const run = async (): Promise<User | null> => {
    window.clearTimeout(lockTimeout)
    // Another tab may have completed login while this tab waited for the lock.
    const raced = await currentUser()
    if (raced) {
      resumeCasdoorSilentLogin()
      return raced
    }
    if (isCasdoorSilentLoginSuppressed() || controller.signal.aborted) return null

    const providers = await authApi.getProviders(callbackPath, {
      timeoutMs: PROVIDER_LOOKUP_TIMEOUT_MS,
    }).catch(() => [])
    const provider = providers.find((candidate) => candidate.silentSignIn)
    if (!provider || controller.signal.aborted) return null

    const authorization = new URL(withBasePath(provider.authorizationUrl), window.location.origin)
    authorization.searchParams.set('silent', 'true')

    const authorizationTimeout = window.setTimeout(() => controller.abort(), AUTHORIZATION_TIMEOUT_MS)
    try {
      const callbackAuthenticated = await receiveCallback(authorization.toString(), attempt, controller.signal)
      if (!callbackAuthenticated) return null
    } finally {
      window.clearTimeout(authorizationTimeout)
    }

    const authenticated = await authApi.getMe({ timeoutMs: CALLBACK_CHECK_TIMEOUT_MS }).catch(() => null)
    if (authenticated) resumeCasdoorSilentLogin()
    return authenticated
  }

  try {
    const locks = (navigator as Navigator & { locks?: LockManagerLike }).locks
    if (locks) {
      lockTimeout = window.setTimeout(() => controller.abort(), LOCK_WAIT_TIMEOUT_MS)
      return await locks.request(LOCK_NAME, { signal: controller.signal }, run)
    }
    return await run()
  } catch {
    return null
  } finally {
    window.clearTimeout(lockTimeout)
  }
}

export function tryCasdoorSilentLogin(locationHref = window.location.href): Promise<User | null> {
  if (!isAutomaticLoginAllowed(locationHref)) return Promise.resolve(null)
  probePromise ??= runSilentLogin()
  return probePromise
}
