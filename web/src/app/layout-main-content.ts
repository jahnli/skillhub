import { APP_FRAME_CLASS_NAME, MARKET_FRAME_CLASS_NAME } from '@/shared/lib/layout-frame'

export const LANDING_MAIN_CLASS_NAME = 'flex-1 relative z-10'
export const SPLIT_AUTH_MAIN_CLASS_NAME = 'flex-1 relative z-10'
export const DEFAULT_MAIN_CLASS_NAME = 'flex-1 relative z-10'
export const DEFAULT_CONTENT_CLASS_NAME = `${APP_FRAME_CLASS_NAME} py-8 lg:py-10`
export const MARKET_CONTENT_CLASS_NAME = `${MARKET_FRAME_CLASS_NAME} py-8 lg:py-10`
export const CONSOLE_MAIN_CLASS_NAME = 'flex min-h-0 flex-1 relative z-10 overflow-hidden bg-background'
export const CONSOLE_CONTENT_CLASS_NAME = 'w-full px-3 flex min-h-0 flex-1'
export const CONSOLE_SIDEBAR_ROW_CLASS_NAME = 'flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row gap-0 [&>aside]:py-4 lg:[&>aside]:pr-5 lg:[&>aside]:pt-8 lg:[&>aside]:pb-6 lg:[&>aside]:border-r lg:[&>aside]:border-border/40'
export const CONSOLE_SIDEBAR_CONTENT_CLASS_NAME = 'flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain pb-7 pt-[18px] lg:pl-10 lg:pt-9'

export const DASHBOARD_PATH_PREFIXES = ['/dashboard', '/settings/'] as const
export const SPLIT_AUTH_PATHS = ['/login', '/login/organization-confirmation'] as const
export const AUTH_ENTRY_PATHS = [...SPLIT_AUTH_PATHS, '/reset-password'] as const

interface AppMainContentLayout {
  mainClassName: string
  contentClassName: string
  sidebarRowClassName?: string
  sidebarContentClassName?: string
}

export function resolveAppMainContentPathname(
  pathname: string,
  resolvedPathname?: string,
): string {
  return resolvedPathname ?? pathname
}

export function getAppMainContentLayout(pathname: string): AppMainContentLayout {
  // Landing sections own full-bleed backgrounds and use the shared frame internally.
  if (pathname === '/') {
    return { mainClassName: LANDING_MAIN_CLASS_NAME, contentClassName: '' }
  }

  // Preserve the separate split-auth composition and its compact form.
  if (SPLIT_AUTH_PATHS.includes(pathname as typeof SPLIT_AUTH_PATHS[number])) {
    return { mainClassName: SPLIT_AUTH_MAIN_CLASS_NAME, contentClassName: '' }
  }

  if (pathname === '/overview') {
    return { mainClassName: DEFAULT_MAIN_CLASS_NAME, contentClassName: 'w-full bg-background' }
  }

  // The market uses wider desktop content with its own responsive gutters.
  if (pathname === '/search') {
    return { mainClassName: DEFAULT_MAIN_CLASS_NAME, contentClassName: MARKET_CONTENT_CLASS_NAME }
  }

  if (pathname !== '/dashboard/publish' && (
    pathname === '/dashboard' || pathname.startsWith('/dashboard/') || pathname.startsWith('/settings/') || pathname.startsWith('/admin/')
  )) {
    return {
      mainClassName: CONSOLE_MAIN_CLASS_NAME,
      contentClassName: CONSOLE_CONTENT_CLASS_NAME,
      sidebarRowClassName: CONSOLE_SIDEBAR_ROW_CLASS_NAME,
      sidebarContentClassName: CONSOLE_SIDEBAR_CONTENT_CLASS_NAME,
    }
  }

  return {
    mainClassName: DEFAULT_MAIN_CLASS_NAME,
    contentClassName: DEFAULT_CONTENT_CLASS_NAME,
  }
}
