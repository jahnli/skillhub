// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { getUserIdentityProfile } from '@/shared/lib/user-identity-profile'
import { UserIdentity } from './user-identity'
import { UserSummary } from './user-summary'

const viewer = vi.hoisted(() => ({ platformRoles: [] as string[] }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: viewer }) }))

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
vi.mock('@/api/client', () => ({ buildApiUrl: (url: string) => url }))

afterEach(() => { cleanup(); viewer.platformRoles = [] })

it.each([false, true])('checks the viewer role for identity popups (super admin: %s)', async privileged => {
  viewer.platformRoles = privileged ? ['USER', 'SUPER_ADMIN'] : ['USER_ADMIN']
  const profile = getUserIdentityProfile({
    name: 'Alice', userId: 'alice', platformRoles: ['SUPER_ADMIN'], jobLevel: 'P6',
    hireDate: '2020-01-02', profile: { phone: '555-0100', birthday: '1990-01-02' },
  })
  render(<UserIdentity profile={profile} />)
  act(() => screen.getByLabelText('Alice', { selector: '.si-identity-avatar' }).focus())
  const card = within(await screen.findByRole('dialog'))
  expect(card.getByText('P6')).toBeDefined()
  for (const text of ['2020-01-02', '555-0100', '1990-01-02']) {
    expect(Boolean(card.queryByText(text))).toBe(privileged)
  }
})

it('uses the directory contact and removes the link when the next account has no contact', () => {
  const profile = getUserIdentityProfile({ name: 'Alice', userId: 'alice', profile: { feishuOpenId: 'ou_alice' } })
  const { rerender } = render(<UserIdentity profile={profile} />)
  expect(screen.getByRole('link', { name: 'Alice' }).getAttribute('href'))
    .toBe('https://applink.feishu.cn/client/chat/open?openId=ou_alice')
  expect(screen.getByText('Alice').closest('a')).toBeNull()
  expect(screen.getByText('alice').closest('a')).toBeNull()
  rerender(<UserIdentity profile={getUserIdentityProfile({ name: 'Bob', userId: 'ou_bob' })} />)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('Bob')).toBeDefined()
})

it('links the candidate avatar but leaves inline summaries unchanged', () => {
  const user = { name: 'Alice', account: 'alice', feishuOpenId: 'ou_alice' }
  const { rerender } = render(<UserSummary {...user} />)
  expect(screen.getByRole('link', { name: 'Alice' }).getAttribute('href')).toContain('openId=ou_alice')
  rerender(<UserSummary {...user} inline />)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('Alice')).toBeDefined()
})
