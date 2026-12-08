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
    coverUrl: '/fixtures/admin-cover.gif',
    location: 'Hangzhou',
    departmentPaths: ['Platform / Research'],
    employeeNumber: '00042',
    jobTitle: 'Engineer',
    jobDescription: 'Design and delivery',
    bio: 'Research lead',
  },
}

test.beforeEach(async ({ page, context }) => {
  await setEnglishLocale(page)
  await page.route('**/fixtures/admin-{avatar,cover}.gif', (route) =>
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
    const active = { ...user, id: 'second', username: 'Samantha Richardson', status: 'ACTIVE', department: null, platformRoles: ['USER_ADMIN'] }
    const role = params.get('role')
    const items = role ? [user, active].filter((item) => item.platformRoles.includes(role) &&
      (!params.get('status') || item.status === params.get('status'))) : params.get('status') === 'ACTIVE' || pageNumber ? [active] : [user]
    return route.fulfill({
      json: { code: 0, data: { items, total: role || params.get('status') ? items.length : 21, page: pageNumber, size: 20 } },
    })
  })
  await page.goto('/admin/users')
  await expect(page.getByRole('button', { name: 'More actions for Alex Lee' })).toBeVisible({
    timeout: 20000,
  })
})

test('shows employment, account times and the full copyable ID beneath the name', async ({ page }) => {
  await expect(page.getByRole('columnheader')).toHaveText([
    'Username', 'Employment overview', 'Time', 'Role', 'Status', 'Actions',
  ])
  const row = page.getByRole('row').filter({ hasText: 'Alex Lee' })
  await expect(row.getByRole('cell')).toHaveCount(6)
  await expect(row).not.toContainText(user.email)
  const identity = row.getByRole('cell').first()
  const avatar = identity.locator('[data-comp^="semi-intl/avatar/"][data-comp$="/UserAvatar"]')
  await expect(avatar.getByText(user.username, { exact: true })).toBeVisible()
  await expect(avatar.getByText(id, { exact: true })).toBeVisible()
  await identity.getByRole('button', { name: 'Copy user ID for Alex Lee' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(id)
  const employment = row.getByRole('cell').nth(1)
  const tableWidth = await page.getByRole('table').evaluate(table => table.clientWidth)
  const employmentWidth = await employment.evaluate(cell => cell.clientWidth)
  expect(employmentWidth / tableWidth).toBeCloseTo(0.26, 2)
  const department = employment.getByText(user.department, { exact: true })
  await expect(department).toBeVisible()
  expect(
    await department.evaluate(
      (el) =>
        el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) && el.scrollWidth <= el.clientWidth,
    ),
  ).toBe(true)
  await expect(employment).toContainText('2024-02-01')
  const times = row.getByRole('cell').nth(2)
  const tooltip = page.getByRole('tooltip')
  for (const [label, timestamp] of [['Registered', user.createdAt], ['Updated', user.updatedAt]]) {
    const entry = times.locator('[tabindex="0"]').filter({ hasText: label })
    await expect(entry.locator('svg')).toBeVisible()
    await expect(entry.locator('time')).toHaveAttribute('datetime', timestamp)
    await expect(entry.locator('time')).toBeVisible()
    await entry.hover()
    await expect(tooltip).toHaveText(label)
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
  }
})

test('reveals the truncated ID on hover and keyboard focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const identity = page.getByRole('cell').filter({ hasText: id }).first()
  const identifier = identity.getByText(id, { exact: true })
  const tooltip = page.getByRole('tooltip')
  await expect.poll(() => identifier.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  await expect(identifier).not.toHaveAttribute('title')
  await identifier.hover()
  await expect(tooltip).toHaveText(id)
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await identifier.focus()
  await expect(tooltip).toHaveText(id)
  await identity.getByText(user.username, { exact: true }).focus()
  await expect(tooltip).toHaveCount(0)
})

test('uses server-side paging, debounced search and status filters', async ({ page }) => {
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const name = page.getByRole('cell').getByText('Samantha Richardson', { exact: true })
  await expect(name).toBeVisible()
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  const employment = page.getByRole('row').filter({ hasText: 'Sam' }).getByRole('cell').nth(1)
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
      json: { code: 0, data: { items: [{ ...account, status }], total: 1, page: 0, size: 20 } },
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
  await page.keyboard.press('Enter')
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('shows a fallback for a broken avatar and fits the profile on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.route('**/fixtures/admin-{avatar,cover}.gif', (route) => route.fulfill({ status: 404 }))
  await page.reload()
  const trigger = page.getByRole('button', { name: 'View profile for Alex Lee' })
  await expect(trigger).toHaveText('A')
  await trigger.click()
  const card = page.getByRole('dialog', { name: 'View profile for Alex Lee' })
  await expect(card).toBeInViewport({ ratio: 1 })
  await expect(card.locator('.si-profile-banner')).toBeVisible()
  await expect(card.locator('.si-profile-banner-image')).toHaveCount(0)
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

test('omits missing employment and personal fields from the avatar card', async ({ page }) => {
  await page.route('**/api/v1/admin/users?*', route => route.fulfill({ json: {
    code: 0,
    data: {
      items: [{ ...user, jobLevel: ' ', hireDate: null, email: '', department: 'Platform',
        profile: { departmentPaths: ['  '], employeeNumber: '', jobTitle: '  ', company: ' ' } }],
      total: 1, page: 0, size: 20,
    },
  } }))
  await page.reload()
  await page.getByRole('button', { name: 'View profile for Alex Lee' }).hover()
  const card = page.getByRole('dialog')
  await expect(card.locator('dt')).toHaveText(['Department'])
  await expect(card.locator('dd')).toHaveText(['Platform'])
  await expect(card.locator('.si-profile-company, .si-profile-description')).toHaveCount(0)
})
