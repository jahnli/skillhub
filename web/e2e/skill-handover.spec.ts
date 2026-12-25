import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test'
import { setEnglishLocale } from './helpers/auth-fixtures'
import { createFreshSession, loginWithCredentials } from './helpers/session'
import { E2eTestDataBuilder, type SeededNamespace, type SeededSkill } from './helpers/test-data-builder'

/**
 * Skill handover through the real API (REQ-HO-01 to REQ-HO-04).
 *
 * The whole surface is hidden while the deployment keeps handover off, so these tests skip on a
 * stack started with SKILLHUB_HANDOVER_ENABLED=false.
 */
test.describe('Skill Handover (Real API)', () => {
  test.describe.configure({ timeout: 150_000 })

  test.beforeEach(async ({ page }, testInfo) => {
    await setEnglishLocale(page)
    // A fresh account per test: the mock session has no TEAM namespace it owns, and handover
    // needs one to publish into and to add the recipient to.
    await createFreshSession(page, testInfo)
  })

  test('transfers directly from My Skills without asking the recipient to accept', async ({ page, browser }, testInfo) => {
    const scenario = await prepareScenario(page, browser, testInfo)
    try {
      const dialog = await openFromMySkills(page, scenario.namespace.slug, scenario.skill)
      await dialog.locator('[data-analytics-id="skill.handover.submit"]').click()
      await expect(page.getByText('Ownership transferred', { exact: true })).toBeVisible()
      await expect(dialog).toHaveCount(0)

      await scenario.recipientPage.goto(`/space/${scenario.namespace.slug}/${scenario.skill.slug}`)
      const panel = scenario.recipientPage.locator('[data-analytics-id="skill.handover.panel"]')
      await expect(panel).toBeVisible()
      await expect(panel.locator('[data-analytics-id="skill.handover.open"]')).toBeVisible()

      // Responsibility moved: the previous owner no longer lists the Skill.
      await page.goto('/dashboard/skills')
      await expect(page.getByText(coordinate(scenario.namespace.slug, scenario.skill.slug))).toHaveCount(0)

      // And the new owner does.
      await scenario.recipientPage.goto('/dashboard/skills')
      await expect(
        scenario.recipientPage.getByText(coordinate(scenario.namespace.slug, scenario.skill.slug)).first(),
      ).toBeVisible()
    } finally {
      await scenario.dispose()
    }
  })

  test('transfers personal ownership from the Skill detail page', async ({ page, browser }, testInfo) => {
    const scenario = await prepareScenario(page, browser, testInfo)
    try {
      await page.goto(`/space/${scenario.namespace.slug}/${scenario.skill.slug}`)
      const panel = page.locator('[data-analytics-id="skill.handover.panel"]')
      await expect(panel).toBeVisible()
      await panel.locator('[data-analytics-id="skill.handover.open"]').click()

      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('heading', { name: 'Transfer personal ownership' })).toBeVisible()
      await dialog
        .locator('[data-analytics-id="skill.handover.recipient"]')
        .filter({ hasText: scenario.recipientName })
        .click()
      await dialog.locator('[data-analytics-id="skill.handover.reason"]').fill('Playwright E2E: detail page entry')
      await dialog.locator('[data-analytics-id="skill.handover.submit"]').click()

      await expect(page.getByText('Ownership transferred', { exact: true })).toBeVisible()
      await scenario.recipientPage.goto('/dashboard/skills')
      await expect(scenario.recipientPage.locator('[data-analytics-id="skill.owned.open"]')
        .filter({ hasText: coordinate(scenario.namespace.slug, scenario.skill.slug) })).toBeVisible()
    } finally {
      await scenario.dispose()
    }
  })

  test('cancelling before confirmation keeps personal ownership unchanged', async ({ page, browser }, testInfo) => {
    const scenario = await prepareScenario(page, browser, testInfo)
    try {
      const dialog = await openFromMySkills(page, scenario.namespace.slug, scenario.skill)
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await page.reload()
      await expect(page.locator('[data-analytics-id="skill.owned.open"]')
        .filter({ hasText: coordinate(scenario.namespace.slug, scenario.skill.slug) })).toBeVisible()
    } finally {
      await scenario.dispose()
    }
  })
})

async function currentUserId(page: Page): Promise<string> {
  const response = await page.context().request.get('/api/v1/auth/me')
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { data: { userId: string } }
  return body.data.userId
}

function coordinate(namespaceSlug: string, skillSlug: string): string {
  return `@${namespaceSlug}/${skillSlug}`
}

async function requireHandoverEnabled(page: Page) {
  const response = await page.context().request.get('/api/v1/auth/me')
  expect(response.ok()).toBeTruthy()
  const body = (await response.json()) as { data?: { skillHandoverEnabled?: boolean } }
  test.skip(body.data?.skillHandoverEnabled !== true, 'Requires a deployment started with SKILLHUB_HANDOVER_ENABLED=true')
}

function getOptionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value ? value : undefined
}

function adminCredentials() {
  return {
    username: getOptionalEnv('E2E_ADMIN_USERNAME') ?? getOptionalEnv('BOOTSTRAP_ADMIN_USERNAME') ?? 'admin',
    password: getOptionalEnv('E2E_ADMIN_PASSWORD') ?? getOptionalEnv('BOOTSTRAP_ADMIN_PASSWORD') ?? 'ChangeMe!2026',
  }
}

interface HandoverScenario {
  builder: E2eTestDataBuilder
  namespace: SeededNamespace
  skill: SeededSkill
  recipientPage: Page
  recipientName: string
  dispose: () => Promise<void>
}

/** Publishes a Skill, then adds a freshly registered second user to its namespace as a member. */
async function prepareScenario(page: Page, browser: Browser, testInfo: TestInfo): Promise<HandoverScenario> {
  await requireHandoverEnabled(page)

  const builder = new E2eTestDataBuilder(page, testInfo)
  await builder.init()

  const recipientContext = await browser.newContext()
  const recipientPage = await recipientContext.newPage()
  await setEnglishLocale(recipientPage)
  const recipient = await createFreshSession(recipientPage, testInfo)

  const adminContext = await browser.newContext()
  const adminPage = await adminContext.newPage()
  await setEnglishLocale(adminPage)
  const adminBuilder = new E2eTestDataBuilder(adminPage, testInfo)
  await loginWithCredentials(adminPage, adminCredentials(), testInfo)
  await adminBuilder.init()

  const dispose = async () => {
    await adminContext.close()
    await recipientContext.close()
    await builder.cleanup()
  }

  try {
    const namespace = await builder.ensureOwnedNamespace()
    const skill = await builder.publishSkill(namespace.slug, {
      displayName: `Handover ${recipient.username}`,
      description: 'Playwright E2E handover fixture',
    })

    const userId = await currentUserId(recipientPage)
    await builder.addNamespaceMember(namespace.slug, userId, 'MEMBER')

    // Approve the version so the Skill is published and readable by the recipient, which is the
    // state a handover is normally started from.
    const reviewTaskId = await adminBuilder.waitForPendingReview(namespace.slug, skill.slug, skill.version)
    await adminBuilder.approveReview(reviewTaskId)

    return { builder, namespace, skill, recipientPage, recipientName: recipient.username, dispose }
  } catch (error) {
    await dispose()
    throw error
  }
}

async function openFromMySkills(page: Page, namespaceSlug: string, skill: SeededSkill) {
  await page.goto('/dashboard/skills')
  const card = page
    .locator('[data-analytics-id="skill.owned.open"]')
    .filter({ hasText: coordinate(namespaceSlug, skill.slug) })
  await expect(card).toBeVisible()

  await card.getByRole('button', { name: /More actions/ }).click()
  await page.locator('[data-analytics-id="skill.handover.open"]').click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Transfer personal ownership' })).toBeVisible()
  await expect(dialog.getByRole('combobox')).toHaveCount(0)
  // The only eligible recipient is the member added for this scenario.
  await dialog.locator('[data-analytics-id="skill.handover.recipient"]').first().click()
  await dialog.locator('[data-analytics-id="skill.handover.reason"]').fill('Playwright E2E: My Skills entry')
  return dialog
}
