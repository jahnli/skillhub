// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import en from '@/i18n/locales/en.json'
import type { AdminUser } from './use-admin-users'
import { AdminUserRow } from './admin-user-row'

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

it('expands all statistics from the list snapshot and returns focus on Escape without requests', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  renderRow(user)
  const trigger = screen.getByRole('button', { name: 'View statistics for Alice' })
  expect(trigger.textContent).toBe('1,234 / 23')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(trigger)
  const details = screen.getByRole('region', { name: 'View statistics for Alice' })
  expect(trigger.getAttribute('aria-controls')).toBe(details.id)
  for (const [label, value] of [
    ['Total Skills', '1,234'], ['Published Skills', '23'], ['Likes received', '67'], ['Downloads', '4,567'],
    ['Bookmarks received', '8'], ['Subscriptions received', '9'], ['Versions submitted in 30 days', '10'],
    ['Suites created', '11'], ['Pending requests', '12'],
  ]) {
    expect(within(details).getByText(label, { exact: true }).nextElementSibling?.textContent).toBe(value)
  }
  expect(details.textContent).toContain('including private, hidden and archived Skills')
  expect(details.textContent).toContain('draft and other Skill versions')
  expect(document.querySelector('time[datetime="2026-12-10T03:04:05.000Z"]')).not.toBeNull()
  fireEvent.keyDown(within(details).getByRole('button', { name: 'Collapse statistics' }), { key: 'Escape' })
  expect(screen.queryByRole('region', { name: 'View statistics for Alice' })).toBeNull()
  expect(document.activeElement).toBe(trigger)
  expect(fetch).not.toHaveBeenCalled()
})

it('keeps missing statistics distinct from a real zero and allows collapsing the details', () => {
  const view = renderRow({ ...user, skillCount: 0, statistics: undefined })
  fireEvent.click(screen.getByRole('button', { name: 'View statistics for Alice' }))
  const details = screen.getByRole('region', { name: 'View statistics for Alice' })
  expect(within(details).getByText('Total Skills').nextElementSibling?.textContent).toBe('0')
  expect(within(details).getByText('Published Skills').nextElementSibling?.textContent).toBe('—')
  expect(within(details).getByText('Last published').nextElementSibling?.textContent).toBe('—')
  fireEvent.click(within(details).getByRole('button', { name: 'Collapse statistics' }))
  expect(screen.queryByRole('region', { name: 'View statistics for Alice' })).toBeNull()
  view.unmount()
  renderRow({ ...user, statistics: { ...user.statistics, publishedSkillCount: 0, receivedLikeCount: 0 } })
  expect(screen.getByRole('button', { name: 'View statistics for Alice' }).textContent).toBe('1,234 / 0')
})
