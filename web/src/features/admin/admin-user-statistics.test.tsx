// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import en from '@/i18n/locales/en.json'
import type { AdminUser } from './use-admin-users'
import { AdminUserRow } from './admin-user-row'

vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: { platformRoles: ['USER_ADMIN'] } }) }))

const i18n = createInstance()
beforeAll(async () => {
  await i18n.use(initReactI18next).init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false } })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const user: AdminUser = {
  userId: 'alice', username: 'Alice', status: 'ACTIVE', platformRoles: [], createdAt: '2026-01-01T00:00:00Z',
  skillCount: 1234,
  statistics: { publishedSkillCount: 23, receivedLikeCount: 67, downloadCount: 4567,
    lastPublishedAt: '2026-12-10T03:04:05Z', receivedStarCount: 8, receivedSubscriptionCount: 9,
    recentVersionCount: 10, createdSuiteCount: 11, pendingReviewCount: 12 },
}

function renderRow(value: AdminUser) {
  const noop = () => {}
  return render(<I18nextProvider i18n={i18n}><table><tbody>
    <AdminUserRow user={value} approving={false} onApprove={noop} onEdit={noop} onToggle={noop} onReset={noop} />
  </tbody></table></I18nextProvider>)
}

it('keeps core counts in the table and opens all statistics without requests', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  renderRow(user)
  const cells = screen.getAllByRole('cell')
  expect(cells).toHaveLength(9)
  expect(cells.slice(1, 4).map(cell => cell.textContent)).toEqual(['23 / 1,234', '67', '4,567'])
  expect(screen.getAllByRole('row')).toHaveLength(1)
  expect(screen.queryByRole('dialog')).toBeNull()
  const trigger = within(cells[1]).getByRole('button', { name: 'View statistics for Alice, 23 published, 1,234 total Skills' })
  expect(within(cells[8]).queryByRole('button', { name: /View statistics/ })).toBeNull()
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'User statistics' })
  expect(within(dialog).getAllByRole('term').slice(0, 2).map(term => term.textContent)).toEqual(['Total Skills', 'Published Skills'])
  for (const [label, value] of [
    ['Total Skills', '1,234'], ['Published Skills', '23'], ['Likes received', '67'], ['Downloads', '4,567'],
    ['Bookmarks received', '8'], ['Subscriptions received', '9'], ['Versions submitted in 30 days', '10'],
    ['Suites created', '11'], ['Pending requests', '12'],
  ]) {
    expect(within(dialog).getByText(label, { exact: true }).nextElementSibling?.textContent).toBe(value)
  }
  expect(document.querySelector('time[datetime="2026-12-10T03:04:05.000Z"]')).not.toBeNull()
  fireEvent.keyDown(dialog, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  expect(fetch).not.toHaveBeenCalled()
})

it('hides private fields on the nested avatar even when the user row has the full profile', async () => {
  renderRow({ ...user, hireDate: '2020-01-02', profile: { company: 'Example', phone: '555-0100', birthday: '1990-01-02' } })
  fireEvent.click(screen.getByRole('button', { name: /View statistics for Alice/ }))
  const dialog = screen.getByRole('dialog', { name: 'User statistics' })
  const avatar = within(dialog).getByText('Alice').closest<HTMLElement>('.si-identity-inline')!
  act(() => avatar.focus())
  const card = (await within(dialog).findByText('Example')).closest('[role="dialog"]')
  expect(card).not.toBe(dialog)
  expect(card?.textContent).not.toMatch(/2020-01-02|555-0100|1990-01-02/)
})

it('keeps missing statistics distinct from a real zero', () => {
  const view = renderRow({ ...user, skillCount: 0, statistics: undefined })
  expect(screen.getAllByRole('cell').slice(1, 4).map(cell => cell.textContent)).toEqual(['— / 0', '—', '—'])
  fireEvent.click(screen.getByRole('button', { name: /View statistics for Alice/ }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText('Total Skills').nextElementSibling?.textContent).toBe('0')
  expect(within(dialog).getByText('Published Skills').nextElementSibling?.textContent).toBe('—')
  expect(within(dialog).getByText('Last published').nextElementSibling?.textContent).toBe('—')
  view.unmount()
  renderRow({ ...user, statistics: { ...user.statistics, publishedSkillCount: 0, receivedLikeCount: 0 } })
  expect(screen.getAllByRole('cell').slice(1, 4).map(cell => cell.textContent)).toEqual(['0 / 1,234', '0', '4,567'])
})
