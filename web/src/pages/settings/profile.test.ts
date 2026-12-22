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
  cachedProfile: { isLoading: false, data: null as Partial<Awaited<ReturnType<typeof profileApi.getProfile>>> | null },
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
  it('announces profile loading to screen readers without showing a spinner', () => {
    cachedProfile.isLoading = true
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).toMatch(/<span[^>]*role="status"[^>]*>common\.loading<\/span>/)
      expect(html).not.toContain('animate-spin')
    } finally {
      cachedProfile.isLoading = false
    }
  })

  it('uses the shared 3D badge and links activity totals, preserving zero and unavailable states', () => {
    const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
    expect(html).toMatch(/data-comp="semi-intl\/avatar\/[^"/]+\/AvatarCard3D"/)
    for (const [path, count] of [['skills', '12'], ['stars', '0'], ['subscriptions', '—']]) {
      expect(html).toMatch(new RegExp(`<a href="/dashboard/${path}">(?:(?!</a>).)*>${count}<`))
    }
  })

  it('keeps the contact details but omits empty groups for accounts without directory data', () => {
    const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
    expect(html).toContain('@test-account')
    expect(html).toContain('test@test.com')
    expect(html).not.toContain('profile.personalDetails')
    expect(html).not.toContain('profile.workDetails')
  })

  it('shows job level and hire date without an empty department when the directory is incomplete', () => {
    cachedProfile.data = { casdoorProfile: { jobLevel: 'P5', hireDate: '2021-03-04' } }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      for (const text of ['profile.workDetails', 'profile.casdoor.jobLevel', 'P5', 'profile.casdoor.hireDate', '2021-03-04']) {
        expect(html).toContain(text)
      }
      expect(html).not.toContain('profile.department')
      expect(html).not.toContain('Department:')
    } finally {
      cachedProfile.data = null
    }
  })

  it.each([
    ['https://example.test/portfolio', true],
    ['https://example.test/portfolio and more', false],
    ['https://not-a-link:invalid', false],
    ['javascript:void(0)', false],
  ])('renders a link only for a standalone web address in the bio (%s)', (bio, isLink) => {
    cachedProfile.data = { casdoorProfile: { bio } }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).toContain(bio)
      expect(html.includes(`href="${bio}"`)).toBe(isLink)
      if (isLink) expect(html).toContain('rel="noopener noreferrer"')
    } finally {
      cachedProfile.data = null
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

  it('keeps the badge and labeled profile details without rendering the saved cover', () => {
    cachedProfile.data = {
      preferredLanguage: 'zh-CN',
      casdoorProfile: {
        gender: 'Female', birthday: '1990-05-06', ethnicity: 'Example ethnicity', location: 'Hangzhou',
        coverUrl: 'https://example.test/cover.png', jobDescription: 'Research team\nPlatform development',
        id: 'private-oidc-id', openId: 'ou_test_account',
      },
    }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).not.toContain('https://example.test/cover.png')
      expect(html).toContain('/AvatarCard3D"')
      expect(html).toMatch(/<dt[^>]*><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><span[^>]*>profile.casdoor.birthday<\/span><\/dt>/)
      for (const text of ['profile.casdoor.genderFemale', '1990-05-06', 'Example ethnicity', 'Hangzhou', 'zh-CN',
        'Research team\nPlatform development']) {
        expect(html).toContain(text)
      }
      expect(html).not.toContain('private-oidc-id')
      expect(html).not.toContain('applink.feishu.cn')
      expect(html).not.toContain('ou_test_account')
    } finally {
      cachedProfile.data = null
    }
  })

  it('omits missing directory values and preserves unrecognized gender text', () => {
    cachedProfile.data = {
      preferredLanguage: null,
      casdoorProfile: { gender: 'Other', ethnicity: ' ', birthday: null, jobDescription: {}, coverUrl: '   ' },
    }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      expect(html).toContain('Other')
      for (const key of ['preferredLanguage', 'casdoor.birthday', 'casdoor.ethnicity', 'casdoor.jobDescription']) {
        expect(html).not.toContain(`profile.${key}`)
      }
      expect(html).not.toContain('[object Object]')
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
      expect(html).toContain('Department:')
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
