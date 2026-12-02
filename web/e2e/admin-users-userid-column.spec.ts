import { expect, test } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'

const id = 'employee-with-a-long-identifier-0123456789'
const user = {
  id,
  username: 'Alex Lee',
  avatarUrl: '/fixtures/admin-avatar.gif',
  email: 'alex@example.test',
  status: 'PENDING',
  platformRoles: ['AUDITOR'],
  department: 'Technology and Product Development / Platform Engineering / Knowledge Systems Research',
  jobLevel: 'L3',
  hireDate: '2024-02-01',
  createdAt: '2024-03-01T10:00:00Z',
  updatedAt: '2025-04-02T11:00:00Z',
  profile: {
    company: 'Example Co',
    departmentPaths: ['Platform / Research'],
    employeeNumber: '00042',
    jobTitle: 'Engineer',
    jobDescription: 'Design and delivery',
    bio: 'Research lead',
  },
}

test.beforeEach(async ({ page, context }) => {
  await setEnglishLocale(page)
  await page.route('**/fixtures/admin-avatar.gif', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'),
    }),
  )
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.route('**/api/web/notifications/unread-count', (route) =>
    route.fulfill({ json: { code: 0, data: { count: 0 } } }),
  )
  await page.route('**/api/web/me/namespaces', (route) => route.fulfill({ json: { code: 0, data: [] } }))
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({
      json: {
        code: 0,
        data: { userId: 'admin', displayName: 'Admin', platformRoles: ['USER_ADMIN'] },
      },
    }),
  )
  await page.route('**/api/v1/admin/users?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const pageNumber = Number(params.get('page'))
    const active = { ...user, id: 'second', username: 'Sam', status: 'ACTIVE', department: null }
    const items = params.get('status') === 'ACTIVE' || pageNumber ? [active] : [user]
    return route.fulfill({
      json: { code: 0, data: { items, total: params.get('status') ? 1 : 21, page: pageNumber, size: 20 } },
    })
  })
  await page.goto('/admin/users')
  await expect(page.getByRole('button', { name: 'More actions for Alex Lee' })).toBeVisible({
    timeout: 20000,
  })
})

test('shows employment, account times and the full copyable ID beneath the name', async ({ page }) => {
  await expect(page.getByRole('columnheader')).toHaveCount(7)
  const row = page.getByRole('row').filter({ hasText: 'Alex Lee' })
  const identity = row.getByRole('cell').first()
  await expect(identity).toContainText(user.username)
  await expect(identity.getByText(id)).toBeVisible()
  await identity.getByRole('button', { name: 'Copy user ID for Alex Lee' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(id)
  const department = row.getByRole('cell').nth(2).getByText(user.department, { exact: true })
  await expect(department).toBeVisible()
  expect(
    await department.evaluate(
      (el) =>
        el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) && el.scrollWidth <= el.clientWidth,
    ),
  ).toBe(true)
  await expect(row.getByRole('cell').nth(2)).toContainText('2024-02-01')
  const times = row.getByRole('cell').nth(3)
  await expect(times.getByTitle('Registered')).toContainText('2024')
  await expect(times.getByTitle('Updated')).toContainText('2025')
})

test('uses server-side paging, debounced search and status filters', async ({ page }) => {
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('cell', { name: /Sam/ }).first()).toBeVisible()
  const employment = page.getByRole('row').filter({ hasText: 'Sam' }).getByRole('cell').nth(2)
  await expect(employment.locator('div').first()).toBeEmpty()
  await expect(employment).toContainText(user.jobLevel)
  const response = page.waitForResponse(
    (res) => res.url().includes('search=employee') && res.url().includes('page=0'),
  )
  await page.getByRole('searchbox').fill('employee')
  await response
  await page.getByRole('combobox', { name: 'Status filter' }).click()
  await page.getByRole('option', { name: 'Active', exact: true }).click()
  await expect(page.getByRole('button', { name: 'More actions for Sam' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset filters' }).click()
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeVisible()
})

test('mobile cards keep the identity, approval and confirmation menu accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Copy user ID for Alex Lee' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'More actions for Alex Lee' }).click()
  await page.getByRole('menuitem', { name: 'Reset Password' }).click()
  await expect(page.getByRole('dialog')).toContainText('Alex Lee')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('opens the avatar profile on hover and keeps it visible while reading', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'View profile for Alex Lee' })
  await expect
    .poll(() => trigger.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1)
  await trigger.hover()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await card.hover()
  await expect(card.locator('img')).toHaveAttribute('src', user.avatarUrl)
  for (const field of [
    user.username,
    `@${id}`,

    'Platform / Research',
    'Example Co',
    'Engineer',
    '00042',
    'Research lead',
    user.jobLevel,
    user.hireDate,
    user.email,
  ]) {
    await expect(card.getByText(field, { exact: true })).toBeVisible()
  }
  await expect(card.getByRole('img', { name: 'Auditor' })).toBeVisible()
  await page.getByRole('heading', { name: 'User Management' }).hover()
  await expect(card).toHaveCount(0)
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('shows a fallback for a broken avatar and fits the profile on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route('**/fixtures/admin-avatar.gif', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  const trigger = page.getByRole('button', { name: 'View profile for Alex Lee' })
  await expect(trigger).toHaveText('A')
  await trigger.click()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await expect(card).toBeInViewport({ ratio: 1 })
  await expect(card.locator('img')).toHaveCount(0)
  await page.getByRole('heading', { name: 'User Management' }).click()
  await expect(card).toHaveCount(0)
})

test('opens and pins the same fully populated card without a second data request', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/admin/users')) requests.push(request.url())
  })
  const trigger = page.getByRole('button', { name: 'View profile for Alex Lee' })
  await trigger.hover()
  const card = page.getByRole('dialog')
  await expect(card.getByText('Example Co')).toBeVisible()
  await expect(card.getByText('00042')).toBeVisible()
  const initialCard = await card.elementHandle()
  const initialHeight = await card.evaluate((el) => el.clientHeight)
  await trigger.click()
  expect(await card.evaluate((el, original) => el === original, initialCard)).toBe(true)
  expect(await card.evaluate((el) => el.clientHeight)).toBe(initialHeight)
  expect(requests).toEqual([])
})

test('lets a super admin read personal fields without an account section', async ({ page }) => {
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({
      json: { code: 0, data: { userId: 'root', displayName: 'Root', platformRoles: ['SUPER_ADMIN'] } },
    }),
  )
  await page.route('**/api/v1/admin/users?*', (route) =>
    route.fulfill({
      json: {
        code: 0,
        data: {
          items: [
            {
              ...user,
              profile: { ...user.profile, phone: '555-0100', birthday: '1990-05-06', ethnicity: 'Example' },
            },
          ],
          total: 1,
          page: 0,
          size: 20,
        },
      },
    }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'View profile for Alex Lee' }).click()
  const card = page.getByRole('dialog')
  await expect(card.getByText('555-0100')).toBeVisible()
  await expect(card.getByText('1990-05-06')).toBeVisible()
  await expect(card.locator('details, summary')).toHaveCount(0)
  await expect(card.getByText('open-account-01')).toHaveCount(0)
})
