import { execFileSync } from 'node:child_process'

export type Language = 'en' | 'zh'

interface LocaleOptions {
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  systemLocale?: () => string
}

/** Locale categories override LANG even when they explicitly request C/POSIX. */
export function resolveLanguage(override?: string, options: LocaleOptions = {}): Language {
  const env = options.env ?? process.env
  const explicit = override?.trim() || env.AI_ASSET_LANG?.trim()
  if (explicit && explicit.toLowerCase() !== 'auto') return languageOf(explicit)
  for (const name of ['LC_ALL', 'LC_MESSAGES', 'LANG'] as const) {
    const locale = env[name]?.trim()
    if (locale) return languageOf(locale)
  }
  try {
    return languageOf((options.systemLocale ?? (() => readSystemLocale(options.platform)))())
  } catch {
    return 'en'
  }
}

function languageOf(locale: string): Language {
  return /^zh(?:[-_.@]|$)/i.test(locale.trim()) ? 'zh' : 'en'
}

type ReadCommand = (command: string, args: string[]) => string

/** Read UI language on desktop systems; Intl supplies the runtime locale elsewhere. */
export function readSystemLocale(
  platform: NodeJS.Platform = process.platform,
  read: ReadCommand = (command, args) => execFileSync(command, args, {
    encoding: 'utf8', windowsHide: true, timeout: 2000, maxBuffer: 16 * 1024,
    stdio: ['ignore', 'pipe', 'ignore']
  }),
  runtimeLocale: () => string = () => Intl.DateTimeFormat().resolvedOptions().locale
): string {
  try {
    if (platform === 'win32') {
      const locale = read('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', '(Get-UICulture).Name']).trim()
      if (locale) return locale
    } else if (platform === 'darwin') {
      const languages = read('/usr/bin/defaults', ['read', '-g', 'AppleLanguages'])
      const first = languages.match(/[a-z]{2,3}(?:-[a-z0-9]+)*/i)?.[0]
      if (first) return first
    }
  } catch {
    // Missing system tools and timeouts must never prevent the CLI from running.
  }
  return runtimeLocale()
}
