const STORAGE_KEY = 'skillhub:casdoor-silent-suppressed'

const RETURN_KEY = 'skillhub:casdoor-logout-return'
let skipDocument = false
let suppressed = false

export function suppressCasdoorSilentLogin(): void {
  suppressed = true
  try {
    window.localStorage.setItem(STORAGE_KEY, '1')
  } catch {
    // In-memory suppression still protects the current document.
  }
}

// Skip the document reached through a logout redirect. A later reload can
// discover a new Casdoor session. Passive expiry must respect local-only logout
// in another tab, so only a federated sign-out replaces the persistent choice.
export function skipCasdoorLoginOnReturn(kind: 'federated' | 'expired'): void {
  skipDocument = true
  try {
    window.sessionStorage.setItem(RETURN_KEY, '1')
    if (kind === 'federated') window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    if (kind === 'federated') suppressCasdoorSilentLogin()
  }
}

export function resumeCasdoorSilentLogin(): void {
  skipDocument = false
  suppressed = false
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.sessionStorage.removeItem(RETURN_KEY)
  } catch {
    // Storage is optional.
  }
}

export function isCasdoorSilentLoginSuppressed(): boolean {
  if (skipDocument) return true
  try {
    if (window.sessionStorage.getItem(RETURN_KEY) === '1') {
      skipDocument = true
      window.sessionStorage.removeItem(RETURN_KEY)
      return true
    }
  } catch {
    // Persistent local-only logout may still be available.
  }
  try {
    suppressed = window.localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    // Keep the in-memory value when storage is unavailable.
  }
  return suppressed
}
