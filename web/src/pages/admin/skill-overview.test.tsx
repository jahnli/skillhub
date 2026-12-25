/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Overview } from '@/features/overview/model'
import en from '@/i18n/locales/en.json'
import { SkillOverviewPage } from './skill-overview'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), auth: vi.fn() }))
vi.mock('@/api/client', () => ({ fetchJson: mocks.fetch }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: mocks.auth }))

let client: QueryClient
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
  mocks.auth.mockReturnValue({ user: { userId: 'a', platformRoles: ['AUDITOR'] } })
})
afterEach(() => {
  cleanup()
  client.clear()
  vi.resetAllMocks()
})

it('links only the contributor avatar to their Feishu chat', async () => {
  mocks.fetch.mockResolvedValueOnce({
    ...overview(17),
    contributors: [{ id: 'alice', name: 'Alice', department: 'eng', submissions: 1, pending: 0,
      lastSubmission: '2026-12-10', card: { profile: { feishuOpenId: 'ou_alice' } } }],
  } satisfies Overview)
  await mount()
  const link = await screen.findByRole('link', { name: 'Alice' })
  expect(link.getAttribute('href')).toBe('https://applink.feishu.cn/client/chat/open?openId=ou_alice')
  expect(screen.getByText('Alice').closest('a')).toBeNull()
  expect(screen.getByText('alice').closest('a')).toBeNull()
})

function pendingRequest() {
  let resolve!: (data: Overview) => void
  const promise = new Promise<Overview>((done) => {
    resolve = done
  })
  mocks.fetch.mockReturnValueOnce(promise)
  return resolve
}

function overview(downloads: number): Overview {
  return {
    departments: [{ id: 'eng', name: 'Engineering', parentId: '0' }],
    skills: [{ id: 'one', department: 'eng', name: 'Tools', lifetimeDownloads: downloads }],
  }
}

async function mount() {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { translation: en } } })
  const page = () => (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <SkillOverviewPage />
      </QueryClientProvider>
    </I18nextProvider>
  )
  const { rerender } = render(page())
  return () => rerender(page())
}

const picker = () => screen.queryByRole('button', { name: /^Department · / })
const loading = () => screen.queryByRole('status', { name: en.common.loading })
const lifetimeDownloads = () =>
  screen.getByText(en.skillOverview.lifetime, { selector: '.ov-label' }).nextElementSibling?.textContent

async function selectPeriod(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /\d{4}\/\d{2}\/\d{2}/ }))
  fireEvent.click(await screen.findByRole('button', { name }))
}

it('shows loading until the directory arrives, then keeps only the selected path across rapid date changes', async () => {
  const first = pendingRequest()
  const lastWeek = pendingRequest()
  const month = pendingRequest()
  await mount()
  expect(loading()?.getAttribute('aria-busy')).toBe('true')
  expect(picker()).toBeNull()
  first(overview(17))
  fireEvent.click(await screen.findByRole('button', { name: 'Engineering' }))
  expect(lifetimeDownloads()).toBe('17')
  await selectPeriod(en.skillOverview.lastWeek)
  expect(picker()?.textContent).toBe('All departments / Engineering')
  expect(picker()?.hasAttribute('disabled')).toBe(true)
  expect(loading()).not.toBeNull()
  expect(screen.queryByText(en.skillOverview.lifetime)).toBeNull()
  await selectPeriod(en.skillOverview.month)
  expect(picker()?.textContent).toBe('All departments / Engineering')
  month(overview(59))
  await waitFor(() => expect(loading()).toBeNull())
  await act(async () => lastWeek(overview(31)))
  expect(lifetimeDownloads()).toBe('59')
  expect(picker()?.hasAttribute('disabled')).toBe(false)
  expect(mocks.fetch).toHaveBeenCalledTimes(3)
})

it('stops loading on failure and restores the selector after a successful retry', async () => {
  mocks.fetch.mockRejectedValueOnce(new Error('Unavailable'))
  const retry = pendingRequest()
  await mount()
  expect((await screen.findByRole('alert')).textContent).toContain('Unavailable')
  expect(loading()).toBeNull()
  expect(picker()).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: en.skillOverview.retry }))
  await waitFor(() => expect(loading()).not.toBeNull())
  retry(overview(24))
  await screen.findByRole('button', { name: 'Department · All departments' })
  expect(lifetimeDownloads()).toBe('24')
  expect(loading()).toBeNull()
})

it('keeps current results during a background refresh and clears the directory when roles change', async () => {
  mocks.fetch.mockResolvedValueOnce(overview(17))
  const refresh = pendingRequest()
  pendingRequest()
  const rerender = await mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Engineering' }))
  void client.invalidateQueries({ queryKey: ['admin', 'skill-overview'] })
  await waitFor(() => expect(picker()?.hasAttribute('disabled')).toBe(true))
  expect(lifetimeDownloads()).toBe('17')
  expect(loading()).toBeNull()
  refresh(overview(42))
  await waitFor(() => expect(lifetimeDownloads()).toBe('42'))
  mocks.auth.mockReturnValue({ user: { userId: 'a', platformRoles: ['SUPER_ADMIN'] } })
  rerender()
  expect(picker()).toBeNull()
  expect(loading()).not.toBeNull()
  expect(screen.queryByText(en.skillOverview.lifetime)).toBeNull()
})

it('does not display directory or loading placeholders for a user without access', async () => {
  mocks.auth.mockReturnValue({ user: { userId: 'b', platformRoles: [] } })
  await mount()
  expect(screen.getByText(en.skillOverview.accessRequired)).toBeTruthy()
  expect(mocks.fetch).not.toHaveBeenCalled()
  expect(picker()).toBeNull()
  expect(loading()).toBeNull()
})
