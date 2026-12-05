// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import { UserAvatarInline } from '@semi-intl/avatar/avatar'
import { createInstance } from 'i18next'
import { afterEach, expect, it } from 'vitest'
import type { AdminUser } from './use-admin-users'
import { getAdminUserHoverCard } from './admin-user-profile'

afterEach(cleanup)

it('lets semi-intl hide empty optional fields while keeping the identity visible', async () => {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { translation: {} } } })
  const user: AdminUser = {
    userId: 'alice', username: 'Alice', status: 'ACTIVE', createdAt: '2024-01-01', platformRoles: [],
    avatarUrl: '  ', jobLevel: ' ', email: '', profile: {
      company: ' ', bio: '\t', employeeNumber: '', jobTitle: ' ', departmentPaths: ['  '],
    },
  }
  render(createElement(UserAvatarInline, {
    user: { name: 'Alice' },
    hoverCard: getAdminUserHoverCard(user, [], i18n.t),
    preview: { label: 'Profile' },
  }))
  const trigger = screen.getByText('Alice').closest<HTMLElement>('.si-identity-inline')!
  act(() => trigger.focus())
  const card = await screen.findByRole('dialog')
  expect(card.textContent).toBe('Alice@alice')
  expect(card.querySelector('dl')).toBeNull()
})
