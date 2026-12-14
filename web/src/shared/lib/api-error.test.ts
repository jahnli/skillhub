import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n/config'

const errorSpy = vi.fn()

vi.mock('./toast', () => ({
  toast: {
    error: errorSpy,
  },
}))

describe('ApiError', () => {
  beforeEach(async () => {
    errorSpy.mockReset()
    await i18n.changeLanguage('zh')
  })

  it('keeps the provided server message key', async () => {
    const { ApiError } = await import('./api-error')

    const error = new ApiError('apiError.unknown', 400, 'server message', 'error.server.key')

    expect(error.serverMessageKey).toBe('error.server.key')
  })
})

describe('handleApiError', () => {
  beforeEach(async () => {
    errorSpy.mockReset()
    await i18n.changeLanguage('zh')
    vi.stubGlobal('window', { location: { pathname: '/', href: '', replace: vi.fn() } })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('redirects to login for unauthorized api errors', async () => {
    const { ApiError, handleApiError } = await import('./api-error')

    handleApiError(new ApiError('apiError.unauthorized', 401))

    expect(errorSpy).toHaveBeenCalled()
    expect(window.location.replace).toHaveBeenCalledWith('/login')
  })

  it('keeps a business URL including the query and fragment on expiry', async () => {
    const { ApiError, handleApiError } = await import('./api-error')
    Object.assign(window.location, { pathname: '/dashboard/reviews', search: '?q=x%26y&page=2', hash: '#items' })
    handleApiError(new ApiError('Unauthorized', 401))
    expect(window.location.replace).toHaveBeenCalledWith(
      `/login?returnTo=${encodeURIComponent('/dashboard/reviews?q=x%26y&page=2#items')}`,
    )
  })

  it.each(['/login', '/login/organization-confirmation', '/auth/casdoor/silent-callback', '/reset-password', '/cli/auth', '/device'])('does not redirect from %s on expiry', async (pathname) => {
    const { ApiError, handleApiError } = await import('./api-error')
    Object.assign(window.location, { pathname, search: '?attempt=private' })
    handleApiError(new ApiError('Unauthorized', 401))
    expect(window.location.replace).not.toHaveBeenCalled()
  })

  it('omits invitation details from the return URL', async () => {
    const { ApiError, handleApiError } = await import('./api-error')
    Object.assign(window.location, { pathname: '/join', hash: '#invitation' })
    handleApiError(new ApiError('Unauthorized', 401))
    expect(window.location.replace).toHaveBeenCalledWith('/login?returnTo=%2Fjoin')
  })

  it('preserves disabled-account reason when redirecting to login', async () => {
    const { ApiError, handleApiError } = await import('./api-error')

    handleApiError(new ApiError('This account has been disabled', 401, 'This account has been disabled'))

    expect(errorSpy).not.toHaveBeenCalled()
    expect(window.location.href).toBe('/login?reason=accountDisabled')
  })

  it('recognizes a Korean disabled-account message after switching to English', async () => {
    const { ApiError, handleApiError } = await import('./api-error')
    await i18n.changeLanguage('en')
    handleApiError(new ApiError('비활성화된 계정입니다', 401, '비활성화된 계정입니다'))
    expect(errorSpy).not.toHaveBeenCalled()
    expect(window.location.href).toBe('/login?reason=accountDisabled')
  })

  it('shows localized network errors in Korean', async () => {
    const { ApiError, handleApiError } = await import('./api-error')
    await i18n.changeLanguage('ko')
    handleApiError(new ApiError('Network error', 0))
    expect(errorSpy).toHaveBeenLastCalledWith('네트워크 연결에 실패했습니다. 네트워크를 확인하세요')
  })

  it('falls back to the server message for non-standard api errors', async () => {
    const { ApiError, handleApiError } = await import('./api-error')

    handleApiError(new ApiError('apiError.unknown', 422, 'Server said no'))

    expect(errorSpy).toHaveBeenLastCalledWith('Server said no')
  })

  it('shows network error message when status is 0 (network disconnected)', async () => {
    const { ApiError, handleApiError } = await import('./api-error')

    handleApiError(new ApiError('Network error', 0))

    expect(errorSpy).toHaveBeenLastCalledWith('网络连接失败，请检查网络')
  })

  it('shows network error message when status is 0 with timeout', async () => {
    const { ApiError, handleApiError } = await import('./api-error')

    handleApiError(new ApiError('error.request.timeout', 0))

    expect(errorSpy).toHaveBeenLastCalledWith('网络连接失败，请检查网络')
  })
})
