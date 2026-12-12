import { expect, test } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'
import { registerSession } from './helpers/session'

test.describe('Dashboard Shell (Real API)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await setEnglishLocale(page)
    await registerSession(page, testInfo)
  })

  test('renders account navigation and overview links', async ({ page }) => {
    await page.goto('/dashboard')

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    const sidebar = page.getByRole('complementary')
    await expect(sidebar.getByRole('link', { name: 'Profile', exact: true })).toBeVisible()
    await expect(sidebar.getByRole('link', { name: 'My Skills', exact: true })).toBeVisible()
    await expect(sidebar.getByRole('link', { name: 'My Suites', exact: true })).toBeVisible()
    await expect(sidebar.getByRole('link', { name: 'API Tokens', exact: true })).toBeVisible()
    await expect(page.getByText('View and manage all your published skills')).toBeVisible()
    await expect(page.getByText('View and manage your skill suites')).toBeVisible()
  })
})

for (const path of ['/dashboard', '/settings/profile']) {
  test(`shows the full self profile in the sidebar on ${path}`, async ({ page }) => {
    const user = { userId: 'sidebar-user', displayName: 'Alex Lee', email: 'alex@example.test', platformRoles: ['USER'] }
    await setEnglishLocale(page)
    await page.route('**/api/v1/auth/me', route => route.fulfill({ json: { code: 0, data: user } }))
    await page.route('**/api/web/me/namespaces', route => route.fulfill({ json: { code: 0, data: [] } }))
    await page.route('**/api/web/notifications/unread-count', route => route.fulfill({ json: { code: 0, data: { count: 0 } } }))
    let profileRequests = 0
    await page.route('**/api/v1/user/profile', route => {
      profileRequests++
      return route.fulfill({ json: { code: 0, data: {
        displayName: user.displayName, email: user.email, company: 'Example Co', employeeNumber: '007', preferredLanguage: 'zh-CN',
        jobTitle: 'Engineer', phone: '555-0100', casdoorProfile: {
          departmentValue: [{ name: 'Platform', department_path_infos: [{ name: 'Engineering' }] }],
          jobLevel: 'L3', hireDate: '2024-06-01', jobDescription: 'Platform development', bio: 'Research lead',
          gender: 'Female', birthday: '1990-05-06', ethnicity: 'Example ethnicity', location: 'Hangzhou',
          openId: 'private-provider-id',
        },
      } } })
    })
    if (path === '/settings/profile') {
      await page.route('**/api/web/me/{skills,stars,subscriptions}?*', route => route.fulfill({
        json: { code: 0, data: { items: [], total: 0, page: 0, size: 1 } },
      }))
    }
    await page.goto(path)

    const sidebar = page.getByRole('complementary')
    for (const text of [user.displayName, user.userId]) {
      await expect(sidebar.getByText(text, { exact: true })).toBeVisible()
    }
    await expect(sidebar.getByText(user.email, { exact: true })).toHaveCount(0)
    const avatar = sidebar.locator('.si-identity-avatar')
    await expect(avatar).toHaveText('A')
    if (path === '/settings/profile') {
      for (const heading of [user.displayName, 'Personal details', 'Employment details']) {
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      }
      for (const field of ['007', 'Female', '1990-05-06', 'Example ethnicity', 'Hangzhou', 'zh-CN', 'Platform development']) {
        await expect(page.getByText(field, { exact: true })).toBeVisible()
      }
      await expect(page.getByText('private-provider-id')).toHaveCount(0)
    } else {
      expect(profileRequests).toBe(0)
    }
    await avatar.hover()
    const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
    for (const field of [user.email, 'Example Co', '007', 'Engineer', '555-0100', 'Engineering / Platform',
      'L3', '2024-06-01', 'Platform development', 'Research lead', '1990-05-06', 'Example ethnicity', 'Hangzhou']) {
      await expect(card.getByText(field, { exact: true })).toBeVisible()
    }
    await expect(card).not.toContainText('private-provider-id')
    await page.getByRole('banner').getByRole('link', { name: 'AI Asset', exact: true }).hover()
    await expect(card).toHaveCount(0)
    await avatar.focus()
    await expect(card.getByText(`@${user.userId}`, { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(card).toHaveCount(0)
    await expect(avatar).toBeFocused()
    expect(profileRequests).toBe(1)
  })
}
