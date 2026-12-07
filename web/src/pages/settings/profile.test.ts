import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import type { profileApi } from '@/api/client'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<typeof import('react-i18next')>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
      i18n: { language: 'en' },
    }),
  }
})

const { cachedProfile } = vi.hoisted(() => ({
  cachedProfile: { data: null as Partial<Awaited<ReturnType<typeof profileApi.getProfile>>> | null },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => cachedProfile,
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => React.createElement('a', { href: to }, children),
}))

vi.mock('@/shared/hooks/use-user-queries', () => ({
  useMySkills: () => ({ data: { total: 12 } }),
  useMyStarsPage: () => ({ data: { total: 0 } }),
  useMySubscriptionsPage: () => ({}),
}))

vi.mock('@/api/client', () => ({
  profileApi: {
    getProfile: vi.fn(),
  },
}))

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: () => ({ user: { userId: 'test-account', displayName: 'Test', avatarUrl: null, email: 'test@test.com', canChangePassword: true } }),
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { ProfileSettingsPage } from './profile'

describe('ProfileSettingsPage', () => {
  it('uses the shared 3D badge and links activity totals, preserving zero and unavailable states', () => {
    const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
    expect(html).toMatch(/data-comp="semi-intl\/avatar\/[^"/]+\/AvatarCard3D"/)
    for (const [path, count] of [['skills', '12'], ['stars', '0'], ['subscriptions', '—']]) {
      expect(html).toMatch(new RegExp(`<a href="/dashboard/${path}">(?:(?!</a>).)*>${count}<`))
    }
  })

  it('shows employee fields from the self-profile response', () => {
    cachedProfile.data = { company: 'Example', department: 'Operations', employeeNumber: '00123', jobTitle: 'Engineer', phone: '+86-123' }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      for (const value of Object.values(cachedProfile.data)) expect(html).toContain(String(value))
    } finally {
      cachedProfile.data = null
    }
  })

  it('displays the account email even if the profile contains a legacy email', () => {
    cachedProfile.data = { email: 'account@example.test', casdoorProfile: { companyEmail: 'employee@example.test' } }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).toContain('account@example.test')
      expect(html).not.toContain('employee@example.test')
    } finally {
      cachedProfile.data = null
    }
  })

  it('shows each department path once and hides identity-provider identifiers', () => {
    cachedProfile.data = { department: 'Operations / Training', casdoorProfile: {
      departmentValue: [
        { name: 'Training', department_id: 'dept-42', leaders: [{ leader_id: 'leader-1' }],
          department_path_infos: [{ department_id: 'parent-1', department_name: 'Operations' }] },
        { name: 'Support', department_path_infos: [{ department_name: 'Services' }, { department_name: 'Support' }] },
      ],
      username: 'legacy-casdoor-login',
      bio: 'I work in training.', location: 'Shanghai', title: 'legacy-title', homepage: 'legacy-homepage',
      avatarCover: 'legacy-cover', registerType: 'legacy-registration',
      groups: ['0017', 'open-example', 'Engineering', 'Quality'], externalUserId: '0017', openId: 'open-example', jobLevel: 'L2',
    } }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html.match(/Operations \/ Training/g)).toHaveLength(1)
      expect(html).toContain('Operations / Training\nServices / Support')
      expect(html).toContain('profile.department')
      expect(html).not.toContain('profile.casdoor.departmentValue')
      for (const text of ['I work in training.', 'Shanghai', 'profile.casdoor.location', 'L2']) {
        expect(html).toContain(text)
      }
      for (const hidden of ['0017', 'open-example', 'Engineering', 'Quality', 'dept-42', 'parent-1', 'leader-1', 'department_path_infos', 'Support / Support']) {
        expect(html).not.toContain(hidden)
      }
      expect(html).not.toContain('profile.casdoor.username')
      expect(html).not.toContain('legacy-')
      expect(html).not.toContain('profile.casdoor.birthday')
    } finally {
      cachedProfile.data = null
    }
  })

  it('displays profile values without editing controls even when policies allow editing', () => {
    cachedProfile.data = {
      displayName: 'Published Name',
      email: 'profile@example.com',
      fieldPolicies: {
        displayName: { editable: true, requiresReview: true },
        email: { editable: true, requiresReview: false },
      },
    }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).toContain('Published Name')
      expect(html).toContain('profile@example.com')
      expect(html).not.toMatch(/<(?:button|form|input)\b/)
    } finally {
      cachedProfile.data = null
    }
  })

  it('does not render a reset-password entry for password-capable users', () => {
    const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
    expect(html).toContain('profile.title')
    expect(html).toContain('Test')
    expect(html).toContain('test@test.com')
    expect(html).not.toContain('profile.resetPassword')
  })
})
