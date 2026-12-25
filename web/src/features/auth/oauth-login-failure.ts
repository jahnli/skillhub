import { withBasePath } from '@/shared/lib/base-path'

const COOKIE = 'AI_ASSET_LOGIN_ERROR'

export function parseOAuthFailure(value: unknown): string | undefined {
  return typeof value === 'string' && (value === 'unknown' || /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value))
    ? value : undefined
}

// Only a matching, short-lived server cookie supplies text. A shared URL cannot supply a message.
export function readOAuthFailure(id: string): string | undefined {
  if (id === 'unknown') return undefined
  try {
    const prefix = `${COOKIE}=${id}.`
    const item = document.cookie.split('; ').find((entry) => entry.startsWith(prefix))
    return item ? decodeURIComponent(item.slice(prefix.length)) : undefined
  } catch {
    return undefined
  }
}

export function clearOAuthFailure(id: string): void {
  try {
    if (readOAuthFailure(id)) document.cookie = `${COOKIE}=; Path=${withBasePath('/login')}; Max-Age=0; SameSite=Lax`
  } catch {
    // The server also expires the message after one minute.
  }
}
