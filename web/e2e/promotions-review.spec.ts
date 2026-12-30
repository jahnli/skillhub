import { expect, test, type Page } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'

type PromotionStatus = 'APPROVED' | 'REJECTED'

function promotion(id: number, status: PromotionStatus, name: string, reviewedAt: string | null = null) {
  return {
    id,
    sourceSkillId: id + 100,
    sourceSkillDisplayName: name,
    sourceSkillSummary: `Summary for ${name}`,
    sourceNamespace: 'team-ai',
    sourceSkillSlug: name.toLowerCase().replaceAll(' ', '-'),
    sourceVersion: '1.3.0',
    sourceVersionFileCount: 23,
    sourceVersionTotalSize: 1_843_200,
    sourceSkillDownloadCount: 18,
    sourceSkillStarCount: 5,
    targetNamespace: 'semi',
    targetSkillId: id + 200,
    status,
    submittedBy: 'owner-1',
    submittedByName: 'Owner One',
    reviewedBy: 'admin-1',
    reviewedByName: 'Admin One',
    reviewComment: status === 'REJECTED' ? 'Needs clearer documentation before promotion.' : 'Looks good.',
    submittedAt: '2026-06-18T12:00:00Z',
    reviewedAt,
  }
}

test.describe('Promotion review dashboard', () => {
  let unexpectedPromotionRequests: string[]
  let expectedPromotionRequests: string[]

  test.beforeEach(async ({ page }) => {
    unexpectedPromotionRequests = []
    expectedPromotionRequests = []
    await setEnglishLocale(page)
    await page.context().setExtraHTTPHeaders({
      'X-Mock-User-Id': 'local-admin',
    })

    await page.route('**/api/v1/site-presentation', route => route.fulfill({
      json: { code: 0, data: { version: 1, settings: { sections: {}, links: {} } } },
    }))
    await page.route('**/api/v1/user/profile', route => route.fulfill({
      json: { code: 0, data: {} },
    }))
    await page.route('**/api/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          msg: 'success',
          data: {
            userId: 'local-admin',
            displayName: 'Local Admin',
            email: 'local-admin@example.com',
            avatarUrl: '',
            oauthProvider: 'mock',
            platformRoles: ['SUPER_ADMIN'],
          },
          timestamp: new Date().toISOString(),
          requestId: 'e2e-auth',
        }),
      })
    })
    await page.route('**/api/web/notifications/unread-count', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          msg: 'success',
          data: { count: 0 },
          timestamp: new Date().toISOString(),
          requestId: 'e2e-notifications',
        }),
      })
    })
    await page.route('**/api/web/me/namespaces', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          msg: 'success',
          data: [],
          timestamp: new Date().toISOString(),
          requestId: 'e2e-namespaces',
        }),
      })
    })
    await page.route('**/api/web/promotion-revocations/pending', route => route.fulfill({
      json: { code: 0, data: [] },
    }))
  })

  async function installPromotionRouteMock(page: Page, expectedSignatures: string[]) {
    expectedPromotionRequests = [...expectedSignatures]

    await page.route('**/api/web/promotions**', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const allowedParams = new Set(['status', 'page', 'size', 'sortBy', 'sortDirection'])
      const extraParams = Array.from(url.searchParams.keys()).filter((key) => !allowedParams.has(key))
      if (request.method() !== 'GET' || url.pathname !== '/api/web/promotions' || extraParams.length > 0) {
        unexpectedPromotionRequests.push(url.toString())
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 400,
            msg: 'unexpected promotion request shape',
            data: null,
            timestamp: new Date().toISOString(),
            requestId: 'e2e-promotions-error',
          }),
        })
        return
      }

      const statusParam = url.searchParams.get('status')
      if (statusParam === null) {
        unexpectedPromotionRequests.push(url.toString())
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 400,
            msg: 'promotion request must include explicit status',
            data: null,
            timestamp: new Date().toISOString(),
            requestId: 'e2e-promotions-error',
          }),
        })
        return
      }

      const statusValues: PromotionStatus[] = ['APPROVED', 'REJECTED']
      if (!statusValues.includes(statusParam as PromotionStatus)) {
        unexpectedPromotionRequests.push(url.toString())
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 400,
            msg: `unexpected status ${statusParam}`,
            data: null,
            timestamp: new Date().toISOString(),
            requestId: 'e2e-promotions-error',
          }),
        })
        return
      }

      const status = statusParam as PromotionStatus
      const sortBy = url.searchParams.get('sortBy')
      const sortDirectionParam = url.searchParams.get('sortDirection')
      const requestSignature = `${status}|${sortBy ?? 'none'}|${sortDirectionParam ?? 'none'}`
      const expectedSignature = expectedPromotionRequests.shift()
      if (requestSignature !== expectedSignature) {
        unexpectedPromotionRequests.push(`${url.toString()} expected ${expectedSignature ?? 'no more requests'}`)
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 400,
            msg: 'unexpected promotion request order',
            data: null,
            timestamp: new Date().toISOString(),
            requestId: 'e2e-promotions-error',
          }),
        })
        return
      }

      if ((sortBy !== 'reviewedAt' || !['ASC', 'DESC'].includes(sortDirectionParam ?? ''))) {
        unexpectedPromotionRequests.push(url.toString())
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 400,
            msg: 'history request must include reviewedAt sort params',
            data: null,
            timestamp: new Date().toISOString(),
            requestId: 'e2e-promotions-error',
          }),
        })
        return
      }

      const dataByStatus: Record<PromotionStatus, ReturnType<typeof promotion>[]> = {
        APPROVED: [
          promotion(2, 'APPROVED', 'Newest Approved', '2026-06-18T09:00:00Z'),
          promotion(3, 'APPROVED', 'Oldest Approved', '2026-06-17T09:00:00Z'),
        ],
        REJECTED: [
          promotion(4, 'REJECTED', 'Newest Rejected', '2026-06-18T08:00:00Z'),
          promotion(5, 'REJECTED', 'Oldest Rejected', '2026-06-16T08:00:00Z'),
        ],
      }

      const items = [...dataByStatus[status]]
      if (sortDirectionParam === 'ASC') {
        items.reverse()
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          msg: 'success',
          data: { items, total: items.length, page: 0, size: 20 },
          timestamp: new Date().toISOString(),
          requestId: 'e2e-promotions',
        }),
      })
    })
  }

  function expectPromotionRequestsSatisfied() {
    expect(unexpectedPromotionRequests).toEqual([])
    expect(expectedPromotionRequests).toEqual([])
  }

  test('starts on revocations and sorts promotion history by reviewed time', async ({ page }) => {
    await installPromotionRouteMock(page, [
      'APPROVED|reviewedAt|DESC',
      'APPROVED|reviewedAt|ASC',
      'REJECTED|reviewedAt|DESC',
      'REJECTED|reviewedAt|ASC',
    ])

    await page.goto('/dashboard/promotions')
    await expect(page.getByRole('heading', { name: 'Global copies' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('No revocation requests')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Pending', exact: true })).toHaveCount(0)

    const approvedDescRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'APPROVED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'DESC'
    })
    await page.getByRole('tab', { name: 'Approved' }).click()
    await approvedDescRequest
    const approvedTable = page.getByRole('table', { name: 'Promotion history' })
    await expect(approvedTable).toBeVisible()
    await expect(approvedTable.getByRole('row').nth(1)).toContainText('Newest Approved')
    await expect(approvedTable.getByRole('row').nth(2)).toContainText('Oldest Approved')

    const approvedAscRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'APPROVED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'ASC'
    })
    await page.getByRole('button', { name: 'Sort by reviewed time ascending' }).click()
    await approvedAscRequest
    await expect(page.getByRole('button', { name: 'Sort by reviewed time descending' })).toBeVisible()
    await expect(approvedTable.getByRole('row').nth(1)).toContainText('Oldest Approved')
    await expect(approvedTable.getByRole('row').nth(2)).toContainText('Newest Approved')

    const rejectedDescRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'REJECTED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'DESC'
    })
    await page.getByRole('tab', { name: 'Rejected' }).click()
    await rejectedDescRequest
    await expect(approvedTable.getByRole('row').nth(1)).toContainText('Newest Rejected')
    await expect(page.getByRole('button', { name: 'Sort by reviewed time ascending' })).toBeVisible()

    const rejectedAscRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'REJECTED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'ASC'
    })
    await page.getByRole('button', { name: 'Sort by reviewed time ascending' }).click()
    await rejectedAscRequest
    await expect(approvedTable.getByRole('row').nth(1)).toContainText('Oldest Rejected')
    await expect(page.getByRole('button', { name: 'Sort by reviewed time descending' })).toBeVisible()

    await page.getByRole('tab', { name: 'Approved' }).click()
    await expect(approvedTable.getByRole('row').nth(1)).toContainText('Oldest Approved')
    await expect(page.getByRole('button', { name: 'Sort by reviewed time descending' })).toBeVisible()
    expectPromotionRequestsSatisfied()
  })

  test('sorter can be toggled from the keyboard', async ({ page }) => {
    await installPromotionRouteMock(page, [
      'APPROVED|reviewedAt|DESC',
      'APPROVED|reviewedAt|ASC',
    ])

    await page.goto('/dashboard/promotions')

    const approvedDescRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'APPROVED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'DESC'
    })
    await page.getByRole('tab', { name: 'Approved' }).click()
    await approvedDescRequest

    const approvedAscRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/api/web/promotions'
        && url.searchParams.get('status') === 'APPROVED'
        && url.searchParams.get('sortBy') === 'reviewedAt'
        && url.searchParams.get('sortDirection') === 'ASC'
    })
    await page.getByRole('button', { name: 'Sort by reviewed time ascending' }).focus()
    await page.keyboard.press('Enter')
    await approvedAscRequest
    await expect(page.getByRole('table', { name: 'Promotion history' }).getByRole('row').nth(1)).toContainText('Oldest Approved')

    await expect(page.getByRole('button', { name: 'Sort by reviewed time descending' })).toBeVisible()
    expectPromotionRequestsSatisfied()
  })
})
