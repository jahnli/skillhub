import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import type { profileApi } from '@/api/client'

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<typeof import('react-i18next')>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => key,
    }),
  }
})

const { cachedProfile } = vi.hoisted(() => ({
  cachedProfile: { data: null as Partial<Awaited<ReturnType<typeof profileApi.getProfile>>> | null },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => cachedProfile,
}))

vi.mock('@/api/client', () => ({
  profileApi: {
    getProfile: vi.fn(),
  },
}))

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: () => ({ user: { displayName: 'Test', avatarUrl: null, email: 'test@test.com', canChangePassword: true } }),
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { ProfileSettingsPage } from './profile'

describe('ProfileSettingsPage', () => {
  it('shows employee fields from the self-profile response', () => {
    cachedProfile.data = { company: 'Example', department: 'Operations', employeeNumber: '00123', jobTitle: 'Engineer', phone: '+86-123' }
    try {
      const html = renderToStaticMarkup(React.createElement(ProfileSettingsPage))
      for (const value of Object.values(cachedProfile.data)) expect(html).toContain(String(value))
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
