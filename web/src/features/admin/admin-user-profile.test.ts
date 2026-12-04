import { createInstance } from 'i18next'
import { expect, it } from 'vitest'
import type { AdminUser } from './use-admin-users'
import { getAdminUserHoverCard } from './admin-user-profile'

it('passes only the identity when no optional profile values are available', async () => {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { translation: {} } } })
  const user: AdminUser = {
    userId: 'alice', username: 'Alice', status: 'ACTIVE', createdAt: '2024-01-01', platformRoles: [],
    avatarUrl: '  ', jobLevel: ' ', email: '', profile: {
      company: ' ', bio: '\t', employeeNumber: '', jobTitle: ' ', departmentPaths: ['  '],
    },
  }
  expect(getAdminUserHoverCard(user, [], i18n.t)).toEqual({ name: 'Alice', userId: 'alice' })
})
