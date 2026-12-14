import { expect, test } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'

const id = 'employee-with-a-long-identifier-0123456789'
const user = {
  id,
  username: 'Alex Lee',
  avatarUrl: '/fixtures/admin-avatar.gif',
  email: 'alex@example.test',
  status: 'PENDING',
  skillCount: 1234,
  statistics: {
    publishedSkillCount: 23, receivedLikeCount: 67, downloadCount: 4567,
    lastPublishedAt: '2026-12-10T03:04:05Z', receivedStarCount: 8,
    receivedSubscriptionCount: 9, recentVersionCount: 10, createdSuiteCount: 11, pendingReviewCount: 12,
  },
  platformRoles: ['AUDITOR'],
  department: 'Technology and Product Development / Platform Engineering / Knowledge Systems Research',
  jobLevel: 'L3',
  hireDate: '2024-02-01',
  createdAt: '2024-03-01T10:00:00Z',
  updatedAt: '2025-04-02T11:00:00Z',
  profile: {
    company: 'Example Co',
    coverUrl: '/fixtures/admin-cover.gif',
    location: 'Hangzhou',
    departmentPaths: ['Platform / Research'],
    employeeNumber: '00042',
    jobTitle: 'Engineer',
    jobDescription: 'Design and delivery',
    bio: 'Research lead',
  },
}

test.beforeEach(async ({ page }) => {
  await setEnglishLocale(page)
  await page.route('**/fixtures/admin-{avatar,cover}.gif', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'),
    }),
  )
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
    const active = { ...user, id: 'second', skillCount: 0, statistics: { ...user.statistics, publishedSkillCount: 0 }, username: 'Samantha Richardson', status: 'ACTIVE', department: null, profile: { ...user.profile, departmentPaths: [] }, platformRoles: ['USER_ADMIN'] }
    const role = params.get('role')
    const items = role ? [user, active].filter((item) => item.platformRoles.includes(role) &&
      (!params.get('status') || item.status === params.get('status'))) : params.get('status') === 'ACTIVE' || pageNumber ? [active] : [user]
    return route.fulfill({
      json: { code: 0, data: { items, total: role || params.get('status') ? items.length : 11, page: pageNumber, size: 10 } },
    })
  })
  await page.goto('/admin/users')
  await expect(page.getByRole('button', { name: 'More actions for Alex Lee' })).toBeVisible({
    timeout: 20000,
  })
})

test('shows employment and the user ID beneath the name', async ({ page }) => {
  await page.setViewportSize({ width: 2048, height: 1000 })
  await expect(page.getByRole('columnheader')).toHaveText([
    'Username', 'Published / Total Skills', 'Likes received', 'Downloads', 'Employment overview', 'Time', 'Role', 'Status', 'Actions',
  ])
  const row = page.getByRole('row').filter({ hasText: 'Alex Lee' })
  await expect(row.getByRole('cell')).toHaveCount(9)
  for (const [index, value] of ['23 / 1,234', '67', '4,567'].entries()) {
    await expect(row.getByRole('cell').nth(index + 1)).toHaveText(value)
  }
  const skillCounts = row.getByRole('cell').nth(1)
  const trigger = skillCounts.getByRole('button', { name: /View statistics for Alex Lee/ })
  await expect(trigger).toHaveText('23 / 1,234')
  await expect(row.getByRole('cell').last()).not.toContainText('More statistics')
  await skillCounts.click({ position: { x: 8, y: 8 } })
  const dialog = page.getByRole('dialog', { name: 'User statistics' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('time')).toHaveAttribute('datetime', '2026-12-10T03:04:05.000Z')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(row).not.toContainText(user.email)
  const identity = row.getByRole('cell').first()
  const avatar = identity.locator('[data-comp^="semi-intl/avatar/"][data-comp$="/UserAvatar"]')
  await expect(avatar.getByText(user.username, { exact: true })).toBeVisible()
  await expect(avatar.getByText(id, { exact: true })).toBeVisible()
  await expect(identity.getByRole('button', { name: /copy/i })).toHaveCount(0)
  const employment = row.getByRole('cell').nth(4)
  const employmentWidth = await employment.evaluate(cell => cell.clientWidth)
  expect(employmentWidth).toBeGreaterThanOrEqual(288)
  expect(employmentWidth).toBeLessThanOrEqual(352)
  const department = employment.getByText(user.profile.departmentPaths[0], { exact: true })
  await expect(department).toBeVisible()
  await expect(employment).not.toContainText(user.department)
  await expect(employment).toContainText('2024-02-01')
})

test.describe('shared account times', () => {
  test.use({ timezoneId: 'Asia/Shanghai' })

  test('renders local seconds and the shared icon tooltips', async ({ page }) => {
    const times = page.getByRole('row').filter({ hasText: 'Alex Lee' }).locator('[data-comp$="/UserActivityTime"]')
    const entries = [
      ['Created', user.createdAt, '2024-03-01 18:00:00'],
      ['Updated', user.updatedAt, '2025-04-02 19:00:00'],
    ]
    for (const [index, [label, timestamp, display]] of entries.entries()) {
      const trigger = times.locator('[tabindex="0"]').filter({ hasText: label })
      const time = times.locator('time').nth(index)
      await expect(time).toHaveAttribute('datetime', new Date(timestamp).toISOString())
      await expect(time).toHaveText(display)
      await trigger.focus()
      await expect(page.locator('.si-profile-tooltip')).toHaveText(label)
      await page.keyboard.press('Escape')
      await expect(page.locator('.si-profile-tooltip')).toHaveCount(0)
    }
  })
})

test('uses server-side paging, debounced search and status filters', async ({ page }) => {
  const secondPage = page.waitForRequest((request) => {
    const url = new URL(request.url())
    return url.pathname === '/api/v1/admin/users' && url.searchParams.get('page') === '1'
  })
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  expect(new URL((await secondPage).url()).searchParams.get('size')).toBe('10')
  const name = page.getByRole('cell').getByText('Samantha Richardson', { exact: true })
  await expect(name).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled()
  const cells = page.getByRole('row').filter({ hasText: 'Samantha Richardson' }).getByRole('cell')
  await expect(cells.nth(1)).toHaveText('0 / 0')
  await expect(cells.nth(2)).toHaveText('67')
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const employment = page.getByRole('row').filter({ hasText: 'Sam' }).getByRole('cell').nth(4)
  await expect(employment).not.toContainText(user.department)
  await expect(employment).not.toContainText(user.profile.departmentPaths[0])
  await expect(employment).toContainText(user.jobLevel)
  const response = page.waitForResponse(
    (res) => res.url().includes('search=employee') && res.url().includes('page=0'),
  )
  await page.getByRole('searchbox').fill('employee')
  await response
  await page.getByRole('combobox', { name: 'Status filter' }).click()
  await page.getByRole('option', { name: 'Active', exact: true }).click()
  await expect(page.getByRole('button', { name: 'More actions for Samantha Richardson' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset filters' }).click()
  await expect(page.getByRole('button', { name: 'Approve', exact: true })).toBeVisible()
})

test('filters users by role across pages and shows the icon beside each role', async ({ page }) => {
  const roleFilter = page.getByRole('combobox', { name: 'Role filter' })
  await expect(page.getByRole('cell', { name: 'Auditor', exact: true }).locator('svg')).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('cell', { name: 'User Admin', exact: true }).locator('svg')).toBeVisible()
  const filtered = page.waitForRequest((req) => {
    const url = new URL(req.url())
    return url.pathname === '/api/v1/admin/users' && url.searchParams.get('role') === 'AUDITOR'
      && url.searchParams.get('page') === '0'
  })
  await roleFilter.click()
  await page.getByRole('option', { name: 'Auditor', exact: true }).click()
  await filtered
  await expect(page.getByRole('cell', { name: 'Auditor', exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Status filter' }).click()
  await page.getByRole('option', { name: 'Active', exact: true }).click()
  await expect(page.getByRole('row')).toHaveCount(0)
  await page.getByRole('button', { name: 'Reset filters' }).first().click()
  await expect(roleFilter).toHaveText('All roles')
  await expect(page.getByRole('cell', { name: 'Auditor', exact: true })).toBeVisible()
})

for (const decision of ['Cancel', 'Confirm'] as const) {
  test(`keeps the page interactive after choosing ${decision} in the disable dialog`, async ({ page }) => {
    let status = 'ACTIVE'
    let disableRequests = 0
    const account = { ...user, id: 'target', username: 'Sam' }
    await page.route('**/api/v1/admin/users?*', (route) => route.fulfill({
      json: { code: 0, data: { items: [{ ...account, status }], total: 1, page: 0, size: 10 } },
    }))
    await page.route('**/api/v1/admin/users/target/disable', (route) => {
      disableRequests++
      status = 'DISABLED'
      return route.fulfill({ json: { code: 0, data: null } })
    })
    await page.reload()
    const more = page.getByRole('button', { name: 'More actions for Sam' })
    await more.click()
    await page.getByRole('menuitem', { name: 'Disable', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: decision, exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('cell', { name: decision === 'Confirm' ? 'Disabled' : 'Active', exact: true })).toBeVisible()
    expect(disableRequests).toBe(decision === 'Confirm' ? 1 : 0)
    const search = page.getByRole('searchbox')
    await search.click({ timeout: 3000 })
    await page.keyboard.type('Sam')
    await expect(search).toHaveValue('Sam')
    await more.click()
    await expect(page.getByRole('menuitem', { name: decision === 'Confirm' ? 'Enable' : 'Disable', exact: true })).toBeVisible()
  })
}

test('mobile table scrolls internally to all statistics and account actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const cells = page.getByRole('row').filter({ hasText: 'Alex Lee' }).getByRole('cell')
  await expect(cells.nth(1)).toHaveText('23 / 1,234')
  await expect(cells).toHaveCount(9)
  await expect(page.getByRole('cell').getByText(id, { exact: true })).toBeInViewport()
  await cells.nth(3).scrollIntoViewIfNeeded()
  await expect(cells.nth(3)).toBeInViewport()
  await expect(cells.nth(3)).toHaveText('4,567')
  const approve = page.getByRole('button', { name: 'Approve', exact: true })
  await approve.scrollIntoViewIfNeeded()
  await expect(approve).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'More actions for Alex Lee' }).click()
  await page.getByRole('menuitem', { name: 'Reset Password' }).click()
  await expect(page.getByRole('dialog')).toContainText('Alex Lee')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('previews the user from statistics and dismisses the profile before the dialog', async ({ page }) => {
  const trigger = page.getByRole('button', { name: /View statistics for Alex Lee/ })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'User statistics', exact: true })
  const profile = dialog.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await expect(dialog.getByRole('heading', { name: 'User statistics' })).toBeFocused()
  await expect(profile).toHaveCount(0)
  const name = dialog.getByText(user.username, { exact: true }).first()
  const originalColor = await name.evaluate(element => getComputedStyle(element).color)
  await name.hover()
  await expect(name).toHaveCSS('color', originalColor)
  await profile.hover()
  await expect(name).toHaveCSS('color', originalColor)
  await expect(profile.getByText(user.email)).toBeVisible()
  await expect(profile.getByText(`@${id}`)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(profile).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await dialog.getByRole('img', { name: user.username }).hover()
  await expect(profile).toBeVisible()
  await dialog.getByRole('heading', { name: 'User statistics' }).hover()
  await expect(profile).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(profile).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(profile).toHaveCount(0)
  await expect(dialog.locator('details')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('opens the avatar profile on hover and keeps it visible while reading', async ({ page }) => {
  const trigger = page.getByRole('cell').locator('.si-identity-avatar')
  await expect
    .poll(() => trigger.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1)
  await trigger.hover()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await card.hover()
  await expect(card.locator('.si-profile-banner-image')).toHaveCSS('background-image', /admin-cover\.gif/)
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
  await expect(card.getByText('Hometown', { exact: true })).toBeVisible()
  await expect(card.getByText(user.profile.location, { exact: true })).toBeVisible()
  await expect(card.getByLabel('Auditor', { exact: true })).toBeVisible()
  await page.getByRole('heading', { name: 'User Management' }).hover()
  await expect(card).toHaveCount(0)
  await trigger.focus()
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('shows a fallback for a broken avatar and fits the profile on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route('**/fixtures/admin-{avatar,cover}.gif', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  const trigger = page.getByRole('cell').locator('.si-identity-avatar')
  await expect(trigger).toHaveText('A')
  await trigger.hover()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await expect(card).toBeInViewport({ ratio: 1 })
  await expect(card.locator('.si-profile-banner')).toBeVisible()
  await expect(card.locator('.si-profile-banner-image')).toHaveCount(0)
  await expect(card.locator('img')).toHaveCount(0)
  await page.getByRole('heading', { name: 'User Management' }).click()
  await expect(card).toHaveCount(0)
})

test('opens the populated card without a second data request', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/admin/users')) requests.push(request.url())
  })
  const trigger = page.getByRole('cell').locator('.si-identity-avatar')
  await trigger.hover()
  const card = page.getByRole('dialog')
  await expect(card.getByText('Example Co')).toBeVisible()
  await expect(card.getByText('00042')).toBeVisible()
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
          size: 10,
        },
      },
    }),
  )
  await page.reload()
  await page.getByRole('cell').locator('.si-identity-avatar').hover()
  const card = page.getByRole('dialog')
  await expect(card.getByText('555-0100')).toBeVisible()
  await expect(card.getByText('1990-05-06')).toBeVisible()
  await expect(card.locator('details, summary')).toHaveCount(0)
  await expect(card.getByText('open-account-01')).toHaveCount(0)
})

test('omits missing employment and personal fields from the avatar card', async ({ page }) => {
  await page.route('**/api/v1/admin/users?*', route => route.fulfill({ json: {
    code: 0,
    data: {
      items: [{ ...user, jobLevel: ' ', hireDate: null, email: '', department: 'Platform',
        profile: { departmentPaths: ['  '], employeeNumber: '', jobTitle: '  ', company: ' ' } }],
      total: 1, page: 0, size: 10,
    },
  } }))
  await page.reload()
  await page.getByRole('cell').locator('.si-identity-avatar').hover()
  const card = page.getByRole('dialog')
  await expect(card.locator('dt')).toHaveText(['Department'])
  await expect(card.locator('dd')).toHaveText(['Platform'])
  await expect(card.locator('.si-profile-company, .si-profile-description')).toHaveCount(0)
})
