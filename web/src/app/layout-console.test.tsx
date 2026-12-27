/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render as testingRender, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SitePresentationSettings } from '@/api/site-presentation'
import { defaultSitePresentation } from '@/shared/hooks/use-site-presentation'
import { applyTheme, THEME_STORAGE_KEY } from '@/shared/lib/theme'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let presentationSettings: SitePresentationSettings | undefined
let pathname = '/dashboard'
let resolvedPathname = '/dashboard'
let roles: string[] = []
let canChangePassword = false
let namespaceRole: 'OWNER' | 'ADMIN' | 'MEMBER' | undefined
const changeLanguage = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  Outlet: () => <div data-testid="outlet">page-content</div>,
  Link: ({ children, to, ...props }: { children: ReactNode; to: string }) => <a href={to} {...props}>{children}</a>,
  useRouterState: () => ({ pathname, resolvedPathname }),
}))
vi.mock('react-i18next', async () => ({
  ...await vi.importActual<typeof import('react-i18next')>('react-i18next'),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en', resolvedLanguage: 'en', changeLanguage } }),
}))
vi.mock('@/shared/hooks/use-site-presentation', async (original) => {
  const actual = await original<typeof import('@/shared/hooks/use-site-presentation')>()
  return { ...actual, useSitePresentation: () => ({ settings: presentationSettings ?? actual.defaultSitePresentation() }) }
})
vi.mock('@/shared/hooks/use-namespace-queries', () => ({ useMyNamespaces: () => ({ data: namespaceRole ? [{ type: 'TEAM', currentUserRole: namespaceRole, status: 'ACTIVE', slug: 'design' }] : [] }) }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: { userId: 'test-reader', displayName: 'Reader', platformRoles: roles, canChangePassword }, isLoading: false }) }))
vi.mock('@semi-intl/avatar/avatar', () => ({ UserAvatarLink: () => null }))
vi.mock('@/shared/components/user-menu', () => ({ UserMenu: () => null }))
vi.mock('@/features/notification/notification-bell', () => ({ NotificationBell: () => null }))

import { APP_FRAME_CLASS_NAME } from '@/shared/lib/layout-frame'
import { APP_HEADER_CONTENT_CLASS_NAME } from './layout-header-style'
import { CONSOLE_CONTENT_CLASS_NAME, MARKET_CONTENT_CLASS_NAME } from './layout-main-content'
import { Layout } from './layout'

function render(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return testingRender(ui, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  })
}

beforeEach(() => { presentationSettings = undefined; pathname = '/dashboard'; resolvedPathname = pathname; roles = []; canChangePassword = false; namespaceRole = undefined })
afterEach(cleanup)

describe('header preference switches', () => {
  function mockDisplay(desktop: boolean, reduced = false) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reduced : desktop,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(desktop ? 1280 : 390)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    changeLanguage.mockClear()
    window.localStorage.removeItem(THEME_STORAGE_KEY)
    applyTheme('light')
  })

  it.each([
    { desktop: true, reduced: false },
    { desktop: true, reduced: true },
    { desktop: false, reduced: false },
  ])('shares one wave across both controls on desktop only ($desktop, reduced=$reduced)', ({ desktop, reduced }) => {
    mockDisplay(desktop, reduced)
    render(<Layout />)
    const header = within(screen.getByRole('banner'))
    const theme = header.getByRole('switch')
    const language = header.getByRole('button', { name: 'English' })
    const waves = () => document.querySelectorAll<HTMLElement>('[data-comp$="/ShockwaveHalo"]')
    vi.spyOn(theme, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 40, 24))
    vi.spyOn(language, 'getBoundingClientRect').mockReturnValue(new DOMRect(150, 0, 80, 24))

    fireEvent.click(language)
    fireEvent.click(header.getByRole('menuitem', { name: 'English' }))
    expect(changeLanguage).not.toHaveBeenCalled()
    expect(header.queryByRole('menu')).toBeNull()
    expect(waves()).toHaveLength(0)

    fireEvent.click(theme)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(waves()).toHaveLength(desktop ? 1 : 0)
    if (desktop) {
      expect(waves()[0].style.getPropertyValue('--si-halo-x')).toBe('120px')
      expect(waves()[0].hasAttribute('data-moving')).toBe(!reduced)
    }

    fireEvent.click(language)
    fireEvent.click(header.getByRole('menuitem', { name: '中文' }))
    expect(changeLanguage).toHaveBeenCalledWith('zh')
    expect(document.activeElement).toBe(language)
    expect(header.queryByRole('menu')).toBeNull()
    expect(waves()).toHaveLength(desktop ? 1 : 0)
    if (desktop) expect(waves()[0].style.getPropertyValue('--si-halo-x')).toBe('190px')
  })

  it('only requests a refraction map while the public page fits the viewport', () => {
    pathname = resolvedPathname = '/'
    mockDisplay(true)
    vi.stubGlobal('SVGFEDisplacementMapElement', class {})
    const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(<Layout />)
    const frame = container.firstElementChild!
    vi.spyOn(frame, 'clientWidth', 'get').mockReturnValue(1280)
    const height = vi.spyOn(frame, 'clientHeight', 'get').mockReturnValue(800)
    const documentHeight = vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(800)
    const theme = screen.getByRole('switch')
    fireEvent.resize(window)
    fireEvent.click(theme)
    expect(canvas).toHaveBeenCalledWith('2d')
    expect(theme.getAttribute('aria-checked')).toBe('true')

    canvas.mockClear()
    height.mockReturnValue(1800)
    fireEvent.resize(window)
    fireEvent.click(theme)
    expect(canvas).not.toHaveBeenCalled()
    expect(theme.getAttribute('aria-checked')).toBe('false')
    expect(document.querySelector('[data-comp$="/ShockwaveHalo"]')).toBeTruthy()

    // An alert above a full-height frame also makes the document scroll.
    height.mockReturnValue(800)
    documentHeight.mockReturnValue(845)
    fireEvent.resize(window)
    fireEvent.click(theme)
    expect(canvas).not.toHaveBeenCalled()

    documentHeight.mockReturnValue(800)
    fireEvent.resize(window)
    fireEvent.click(theme)
    expect(canvas).toHaveBeenCalledWith('2d')
  })
})

describe('shared console layout composition', () => {
  it.each(['USER', 'AUDITOR', 'SUPER_ADMIN'])('links to the overview from favorites for %s', (role) => {
    roles = [role]
    pathname = resolvedPathname = '/dashboard/stars'
    render(<Layout />)
    const link = { name: 'skillOverview.title' }
    expect(within(screen.getByRole('banner')).getByRole('link', link).getAttribute('href')).toBe('/overview')
    const sidebar = within(screen.getByRole('complementary'))
    expect(sidebar.getByRole('link', link).getAttribute('href')).toBe('/overview')
    fireEvent.click(sidebar.getByRole('button', { name: /dashboard.navigation/ }))
    expect(sidebar.getAllByRole('link', link).map(item => item.getAttribute('href'))).toEqual(['/overview', '/overview'])
  })

  it('keeps a single market entry in desktop and expanded mobile navigation', () => {
    pathname = '/search'
    resolvedPathname = pathname
    render(<Layout />)
    expect(screen.getByRole('link', { name: 'nav.marketplace' }).getAttribute('href')).toBe('/search')
    expect(screen.queryByRole('link', { name: 'nav.githubSkills' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'layout.openNavigation' }))
    expect(screen.getAllByRole('link', { name: 'nav.marketplace' })).toHaveLength(2)
    expect(screen.queryByRole('link', { name: 'nav.githubSkills' })).toBeNull()
  })

  it.each(['/', '/search', '/dashboard'])('omits the global footer on %s even when legacy settings enable it', (path) => {
    pathname = path
    resolvedPathname = path
    presentationSettings = defaultSitePresentation()
    presentationSettings.sections.footer.enabled = true
    render(<Layout />)
    expect(screen.queryByRole('contentinfo')).toBeNull()
    expect(screen.getByRole('main').contains(screen.getByTestId('outlet'))).toBe(true)
  })

  it.each(['/dashboard', '/dashboard/skills', '/dashboard/tokens', '/settings/profile', '/admin/users', '/admin/labels', '/admin/system-config', '/admin/namespace-enrollment', '/admin/namespaces', '/admin/audit-log'])('renders exactly one sidebar beside the content on %s', (path) => {
    pathname = path
    resolvedPathname = path
    render(<Layout />)
    expect(screen.getAllByRole('complementary')).toHaveLength(1)
    expect(within(screen.getByRole('complementary')).queryByTestId('outlet')).toBeNull()
    expect(screen.getByRole('main').contains(screen.getByTestId('outlet'))).toBe(true)
  })

  it.each(['/dashboard/publish', '/search', '/login', '/space/team/skill'])('does not add console navigation to %s', (path) => {
    pathname = path
    resolvedPathname = path
    render(<Layout />)
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it.each(['/search', '/github', '/suites', '/settings/profile', '/dashboard/reviews/42', '/dashboard/publish'])('keeps the header full width and preserves the main frame on %s', (path) => {
    pathname = path
    resolvedPathname = path
    render(<Layout />)
    const headerFrame = screen.getByRole('banner').firstElementChild
    for (const token of APP_HEADER_CONTENT_CLASS_NAME.split(' ')) {
      expect(headerFrame?.classList.contains(token)).toBe(true)
    }
    const contentClassName = path.startsWith('/settings/') || path === '/dashboard/reviews/42'
      ? CONSOLE_CONTENT_CLASS_NAME
      : path === '/search' ? MARKET_CONTENT_CLASS_NAME : APP_FRAME_CLASS_NAME
    for (const token of contentClassName.split(' ')) {
      expect(screen.getByRole('main').firstElementChild?.classList.contains(token)).toBe(true)
    }
    expect(screen.getByRole('banner').classList.contains('max-w-[1440px]')).toBe(false)
  })

  it('keeps global navigation collapsible on intermediate screens without changing the console breakpoint', () => {
    render(<Layout />)
    const header = screen.getByRole('banner')
    const desktopNavigation = within(header).getByRole('navigation')
    const toggle = within(header).getByRole('button', { name: 'layout.openNavigation' })
    expect(desktopNavigation.classList.contains('xl:flex')).toBe(true)
    expect(desktopNavigation.classList.contains('lg:flex')).toBe(false)
    expect(toggle.classList.contains('xl:hidden')).toBe(true)
    fireEvent.click(toggle)
    const expandedNavigation = screen.getAllByRole('navigation')
      .find(navigation => navigation.parentElement?.classList.contains('sticky'))
    expect(expandedNavigation?.parentElement?.classList.contains('xl:hidden')).toBe(true)
    expect(screen.getByRole('complementary').classList.contains('lg:w-56')).toBe(true)
  })

  it('preserves mobile navigation and frames the expanded menu consistently', () => {
    render(<Layout />)
    const toggle = screen.getByRole('button', { name: 'layout.openNavigation' })
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const mobileLink = screen.getAllByRole('link', { name: 'nav.marketplace' })
      .find(link => link.parentElement?.classList.contains('flex-col'))
    expect(mobileLink).toBeTruthy()
    for (const token of APP_FRAME_CLASS_NAME.split(' ')) {
      expect(mobileLink?.parentElement?.classList.contains(token)).toBe(true)
    }
    // Routing is mocked here; exercise the menu callback without jsdom document navigation.
    mobileLink!.addEventListener('click', event => event.preventDefault(), { once: true })
    fireEvent.click(mobileLink!)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('retains role and account-capability filtering in the centralized sidebar', () => {
    const view = render(<Layout />)
    const sidebar = screen.getByRole('complementary')
    expect(within(sidebar).queryByText('sidebar.governance')).toBeNull()
    expect(within(sidebar).queryByText('sidebar.githubSync')).toBeNull()
    expect(within(sidebar).queryByText('sidebar.security')).toBeNull()
    expect(within(sidebar).getByRole('link', { name: 'sidebar.profile' }).getAttribute('href')).toBe('/settings/profile')
    roles = ['SKILL_ADMIN']
    canChangePassword = true
    view.rerender(<Layout />)
    expect(within(sidebar).getByText('sidebar.governance')).toBeTruthy()
    expect(within(sidebar).queryByText('sidebar.githubSync')).toBeNull()
    expect(within(sidebar).getByText('sidebar.security')).toBeTruthy()
    roles = ['SUPER_ADMIN']
    view.rerender(<Layout />)
    expect(within(sidebar).getByText('sidebar.githubSync')).toBeTruthy()
  })

  it('shows the unified review entry only for authorized namespace managers', () => {
    const view = render(<Layout />)
    const sidebar = screen.getByRole('complementary')
    expect(within(sidebar).queryByRole('link', { name: 'reviewCenter.title' })).toBeNull()
    namespaceRole = 'OWNER'
    view.rerender(<Layout />)
    expect(within(sidebar).getByRole('link', { name: 'reviewCenter.title' }).getAttribute('href')).toBe('/dashboard/reviews')
    namespaceRole = 'MEMBER'
    view.rerender(<Layout />)
    expect(within(sidebar).queryByRole('link', { name: 'reviewCenter.title' })).toBeNull()
  })

  it.each([
    { platformRoles: [], visible: [] },
    { platformRoles: ['USER'], visible: [] },
    { platformRoles: ['SKILL_ADMIN'], visible: [] },
    { platformRoles: ['NAMESPACE_ADMIN'], visible: [] },
    { platformRoles: ['USER_ADMIN'], visible: ['/admin/users'] },
    { platformRoles: ['AUDITOR'], visible: ['/admin/audit-log'] },
    { platformRoles: ['USER_ADMIN', 'AUDITOR'], visible: ['/admin/users', '/admin/audit-log'] },
    { platformRoles: ['SUPER_ADMIN'], visible: ['/admin/users', '/admin/labels', '/admin/system-config', '/admin/namespace-enrollment', '/admin/namespaces', '/admin/audit-log'] },
  ])('preserves the moved admin links for $platformRoles on desktop and mobile', ({ platformRoles, visible }) => {
    roles = platformRoles
    namespaceRole = 'OWNER'
    render(<Layout />)
    const sidebar = screen.getByRole('complementary')
    const destinations = [
      { label: 'user.menu.users', path: '/admin/users', analyticsId: 'admin.users.open' },
      { label: 'user.menu.labels', path: '/admin/labels', analyticsId: 'admin.labels.open' },
      { label: 'user.menu.systemConfig', path: '/admin/system-config', analyticsId: 'admin.settings.open' },
      { label: 'namespaceEnrollment.title', path: '/admin/namespace-enrollment', analyticsId: null },
      { label: 'user.menu.namespacesAdmin', path: '/admin/namespaces', analyticsId: 'admin.namespaces.open' },
      { label: 'user.menu.auditLog', path: '/admin/audit-log', analyticsId: 'admin.audit.open' },
    ]

    const checkLinks = (expectedCount: number) => {
      for (const { label, path, analyticsId } of destinations) {
        const links = within(sidebar).queryAllByRole('link', { name: label })
        expect(links).toHaveLength(visible.includes(path) ? expectedCount : 0)
        for (const link of links) {
          expect(link.getAttribute('href')).toBe(path)
          expect(link.getAttribute('data-analytics-id')).toBe(analyticsId)
        }
      }
    }

    checkLinks(1)
    fireEvent.click(within(sidebar).getByRole('button', { name: 'dashboard.navigation' }))
    checkLinks(2)
  })

  it('highlights the current admin page in the sidebar', () => {
    roles = ['SUPER_ADMIN']
    pathname = '/admin/namespaces'
    resolvedPathname = pathname
    render(<Layout />)
    const sidebar = screen.getByRole('complementary')
    expect(within(sidebar).getByRole('link', { name: 'user.menu.namespacesAdmin' }).classList.contains('bg-accent')).toBe(true)
    expect(within(sidebar).getByRole('link', { name: 'sidebar.namespaces' }).classList.contains('bg-accent')).toBe(false)
  })

  it('keeps a single frame while settings-to-dashboard navigation resolves', () => {
    pathname = '/dashboard/skills'
    resolvedPathname = '/settings/profile'
    const view = render(<Layout />)
    const main = screen.getByRole('main')
    expect(main.firstElementChild?.className).toBe(CONSOLE_CONTENT_CLASS_NAME)
    expect(within(screen.getByRole('complementary')).getByRole('link', { name: 'sidebar.profile' }).classList.contains('bg-accent')).toBe(true)
    resolvedPathname = pathname
    view.rerender(<Layout />)
    expect(main.firstElementChild?.className).toBe(CONSOLE_CONTENT_CLASS_NAME)
    expect(screen.getAllByRole('complementary')).toHaveLength(1)
  })

  it('keeps the previous console shell while navigation to standalone publish is pending', () => {
    pathname = '/dashboard/publish'
    resolvedPathname = '/dashboard'
    render(<Layout />)
    expect(screen.getAllByRole('complementary')).toHaveLength(1)
  })
})
