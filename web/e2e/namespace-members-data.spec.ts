import { expect, test } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'
import { loginWithCredentials } from './helpers/session'
import { E2eTestDataBuilder } from './helpers/test-data-builder'

test.describe('Namespace Members Data (Real API)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await setEnglishLocale(page)
    await loginWithCredentials(page, {
      username: process.env.E2E_ADMIN_USERNAME ?? process.env.BOOTSTRAP_ADMIN_USERNAME ?? 'admin',
      password: process.env.E2E_ADMIN_PASSWORD ?? process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'ChangeMe!2026',
    }, testInfo)
  })

  test('opens members management for writable namespace', async ({ page }, testInfo) => {
    const builder = new E2eTestDataBuilder(page, testInfo)
    await builder.init()

    try {
      const namespace = await builder.createNamespace('e2e-members')
      expect(namespace.type).toBe('TEAM')

      await page.goto(`/dashboard/namespaces/${namespace.slug}/members`)

      await expect(page.getByRole('heading', { name: namespace.displayName, exact: true })).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Space management' })
        .getByRole('link', { name: 'Members', exact: true })).toHaveAttribute('aria-current', 'page')
      await expect(page.getByText(`@${namespace.slug}`, { exact: true })).toBeVisible()
      await expect(page.getByRole('table')).toBeVisible()
    } finally {
      await builder.cleanup()
    }
  })
})


test('shows the member identity and the same profile preview as user management', async ({ page }) => {
  await setEnglishLocale(page)
  const team = { id: 1, slug: 'identity-team', displayName: 'Identity Team', type: 'TEAM', status: 'ACTIVE', currentUserRole: 'MEMBER' }
  const member = {
    id: 2, userId: 'team-member-with-a-long-identifier-0123456789', displayName: 'Alex Lee',
    card: {
      platformRoles: ['AUDITOR'], department: 'Platform', jobLevel: 'L3', hireDate: '2024-06-01',
      profile: { coverUrl: '/member-cover.gif', departmentPaths: ['Engineering / Platform'],
        company: 'Example Co', bio: 'Platform engineering', employeeNumber: '007', jobTitle: 'Engineer' },
    },
    avatarUrl: '/member-avatar.gif', email: 'alex@example.test', role: 'MEMBER', createdAt: '2026-10-13T00:00:00Z',
  }
  await page.route('**/api/web/notifications/unread-count', route => route.fulfill({ json: { code: 0, data: { count: 0 } } }))
  await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { code: 0, data: { userId: 'viewer', displayName: 'Team administrator', platformRoles: ['USER_ADMIN'] } } }))
  await page.route('**/api/web/me/namespaces', route => route.fulfill({ json: { code: 0, data: [team] } }))
  await page.route('**/api/web/namespaces/identity-team', route => route.fulfill({ json: { code: 0, data: team } }))
  await page.route('**/api/web/namespaces/identity-team/members?*', route => route.fulfill({ json: { code: 0, data: { items: [member], total: 1, page: 0, size: 20 } } }))
  await page.route('**/member-{avatar,cover}.gif', route => route.fulfill({
    contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'),
  }))
  await page.goto('/dashboard/namespaces/identity-team/members')
  const identity = page.getByRole('cell').filter({ hasText: member.userId })
  await expect(identity.getByText(member.displayName, { exact: true })).toBeVisible()
  await expect(identity.locator('img')).toHaveAttribute('src', member.avatarUrl)
  expect(await identity.evaluate(cell => cell.clientWidth)).toBe(272)
  await expect(identity.getByText(member.userId, { exact: true })).toBeVisible()
  await expect(identity.getByRole('button')).toHaveCount(0)
  const avatar = identity.locator('.si-identity-avatar')
  await avatar.focus()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await expect(card.locator('.si-profile-banner-image')).toHaveCSS('background-image', /member-cover\.gif/)
  await expect(card.getByLabel('Auditor', { exact: true })).toBeVisible()
  for (const value of [member.email, 'Engineering / Platform', 'L3', '2024-06-01', 'Example Co', '007', 'Engineer', 'Platform engineering']) {
    await expect(card.getByText(value, { exact: true })).toBeVisible()
  }
  await expect(page.getByRole('columnheader', { name: 'Email', exact: true })).toHaveCount(0)
  const memberCardText = await card.innerText()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)

  const adminUser = { ...member.card, id: member.userId, username: member.displayName, email: member.email,
    avatarUrl: member.avatarUrl, status: 'ACTIVE', createdAt: member.createdAt, updatedAt: member.createdAt }
  await page.route('**/api/v1/admin/users?*', route => route.fulfill({
    json: { code: 0, data: { items: [adminUser], total: 1, page: 0, size: 20 } },
  }))
  await page.goto('/admin/users')
  await page.getByRole('cell').locator('.si-identity-avatar').hover()
  await expect(card).toHaveText(memberCardText, { useInnerText: true })
  await expect(card.getByLabel('Auditor', { exact: true })).toBeVisible()
  await expect(card.locator('.si-profile-banner-image')).toHaveCSS('background-image', /member-cover\.gif/)
})
