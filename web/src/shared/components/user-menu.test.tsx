import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import * as mod from './user-menu'
import { UserMenu } from './user-menu'

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return {
    ...actual,
    useState: (initialValue: unknown) => [
      typeof initialValue === 'boolean' ? true : initialValue,
      vi.fn(),
    ],
  }
})

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<typeof import('react-i18next')>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
    }),
  }
})

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
    onClick,
    to,
  }: {
    children: ReactNode
    className?: string
    onClick?: () => void
    to: string
  }) => (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        event.preventDefault()
        onClick?.()
      }}
    >
      {children}
    </a>
  ),
}))

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    setQueryData: vi.fn(),
  }),
}))

vi.mock('@/api/client', () => ({
  authApi: {
    logoutWithProvider: vi.fn(),
  },
}))

vi.mock('@/shared/hooks/use-namespace-queries', () => ({
  useMyNamespaces: () => ({ data: [] }),
}))

/**
 * UserMenu is a React component that renders a hover/click dropdown menu with
 * personal navigation links and logout.
 */
describe('user-menu module exports', () => {
  it('exports the UserMenu component', () => {
    expect(mod.UserMenu).toBeTypeOf('function')
  })
})

describe('UserMenu navigation', () => {
  it('lists personal destinations in the requested order', () => {
    const html = renderToStaticMarkup(
      <UserMenu
        user={{
          displayName: 'Skill Author',
          platformRoles: ['USER'],
        }}
      />,
    )

    expect(html).toContain('href="/settings/profile"')
    expect(html).toContain('user.menu.profile')
    expect(html.indexOf('user.menu.profile')).toBeLessThan(html.indexOf('user.menu.mySkills'))
    expect(html).toContain('user.menu.mySkills')
    expect(html).toContain('user.menu.mySuites')
    expect(html).toContain('user.menu.dashboard')
    expect(html.indexOf('user.menu.mySkills')).toBeLessThan(html.indexOf('user.menu.mySuites'))
    expect(html.indexOf('user.menu.mySuites')).toBeLessThan(html.indexOf('user.menu.dashboard'))
  })

  it('keeps dashboard-only personal links out of the compact avatar menu', () => {
    const html = renderToStaticMarkup(
      <UserMenu
        user={{
          displayName: 'Skill Author',
          platformRoles: ['USER'],
        }}
      />,
    )

    expect(html).toContain('user.menu.dashboard')
    expect(html).not.toContain('user.menu.reviewProgress')
    expect(html).not.toContain('user.menu.security')
  })

  it('leaves administrator destinations to the sidebar', () => {
    const html = renderToStaticMarkup(
      <UserMenu
        user={{
          displayName: 'Administrator',
          platformRoles: ['SUPER_ADMIN'],
        }}
      />,
    )

    expect(html).not.toContain('user.menu.users')
    expect(html).not.toContain('user.menu.labels')
    expect(html).not.toContain('user.menu.systemConfig')
    expect(html).not.toContain('user.menu.namespacesAdmin')
    expect(html).not.toContain('user.menu.auditLog')
  })

  it.each(['SKILL_ADMIN', 'USER_ADMIN', 'SUPER_ADMIN'])(
    'leaves the review center in the sidebar for %s users',
    (role) => {
      const html = renderToStaticMarkup(
        <UserMenu user={{ displayName: 'Reviewer', platformRoles: [role] }} />,
      )

      expect(html).not.toContain('href="/dashboard/reviews"')
      expect(html).not.toContain('reviewCenter.title')
    },
  )

  it('does not show the global review center to regular users', () => {
    const html = renderToStaticMarkup(
      <UserMenu user={{ displayName: 'Regular User', platformRoles: ['USER'] }} />,
    )

    expect(html).not.toContain('href="/dashboard/reviews"')
  })

  it('leaves security settings in the sidebar regardless of password capability', () => {
    const enabledHtml = renderToStaticMarkup(
      <UserMenu user={{ displayName: 'Local User', platformRoles: ['USER'], canChangePassword: true }} />,
    )
    const disabledHtml = renderToStaticMarkup(
      <UserMenu user={{ displayName: 'OAuth User', platformRoles: ['USER'], canChangePassword: false }} />,
    )

    expect(enabledHtml).not.toContain('user.menu.security')
    expect(disabledHtml).not.toContain('user.menu.security')
  })

  it('explains upstream CAS sessions next to the local logout action', () => {
    const cas = renderToStaticMarkup(<UserMenu user={{ displayName: 'CAS User', oauthProvider: 'enterprise-cas:connection-a' }} />)
    const saml = renderToStaticMarkup(<UserMenu user={{ displayName: 'SAML User', oauthProvider: 'enterprise-saml:connection-a' }} />)
    const local = renderToStaticMarkup(<UserMenu user={{ displayName: 'Local User', oauthProvider: 'local' }} />)
    expect(cas).toContain('user.menu.logout')
    expect(cas).toContain('organizationCas.logoutHint')
    expect(saml).toContain('employeeSaml.logoutHint')
    expect(local).not.toContain('employeeSaml.logoutHint')
    expect(local).not.toContain('organizationCas.logoutHint')
  })

  it('always keeps logout available', () => {
    const html = renderToStaticMarkup(
      <UserMenu
        user={{
          displayName: 'Local User',
          platformRoles: ['USER'],
        }}
      />,
    )

    expect(html).toContain('user.menu.logout')
  })
})
