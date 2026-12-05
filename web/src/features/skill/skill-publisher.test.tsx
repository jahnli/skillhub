// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillPublisherProfile, SkillSummary, User } from '@/api/types'
import { getPublisherProfile, SkillPublisher } from './skill-publisher'

const mocks = vi.hoisted(() => ({ getProfile: vi.fn(), user: null as User | null }))
vi.mock('@/api/client', () => ({
  buildApiUrl: (url: string) => `/registry${url}`,
  skillPublisherApi: { getProfile: mocks.getProfile },
}))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }),
}))

const skill: SkillSummary = {
  id: 7, namespace: 'team', slug: 'demo', displayName: 'Demo', ownerId: 'alice',
  downloadCount: 0, starCount: 0, ratingCount: 0, canSubmitPromotion: false,
  updatedAt: '2026-12-05T00:00:00Z',
}
const full: SkillPublisherProfile = {
  displayName: 'Alice', avatarUrl: '/alice.png', company: 'Example', department: 'Fallback',
  departmentPaths: ['Engineering / Tools', 'Engineering / Platform'], employeeNumber: 'E100',
  jobTitle: 'Engineer', jobLevel: 'P6', hireDate: '2020-01-02', jobDescription: 'Build tools',
  bio: 'Hello\nWorld', email: 'alice@example.test', phone: '555-0100', gender: 'female',
  birthday: '1990-01-02', ethnicity: 'Example ethnicity', username: 'alice.account', platformRoles: ['SUPER_ADMIN'],
}
function setup(initialSkill: SkillSummary = { ...skill, publisherProfile: full }) {
  const element = (item: SkillSummary) => <SkillPublisher skill={item}
    name={item.ownerId === 'bob' ? 'Bob' : 'Alice'} avatarUrl="/registry/summary.png" />
  const view = render(element(initialSkill))
  return { ...view, rerenderSkill: (item: SkillSummary) => view.rerender(element(item)) }
}

async function focusPublisher(name = 'Alice') {
  const identity = screen.getByLabelText(name, { selector: '.si-identity-avatar' })
  act(() => identity.focus())
  return screen.findByRole('dialog')
}

beforeEach(() => {
  mocks.getProfile.mockReset()
  mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['USER'] }
})
afterEach(() => { cleanup(); expect(mocks.getProfile).not.toHaveBeenCalled() })

describe('publisher directory card', () => {
  it('opens only from the avatar, not from the publisher name or surrounding space', async () => {
    setup()
    vi.useFakeTimers()
    try {
      const name = screen.getByText('Alice')
      const identity = name.closest<HTMLElement>('.skill-publisher-identity')!
      fireEvent.mouseOver(identity)
      fireEvent.mouseEnter(identity)
      fireEvent.mouseOver(name)
      fireEvent.mouseEnter(name)
      await act(async () => { await vi.advanceTimersByTimeAsync(500) })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(name.closest('[tabindex]')).toBeNull()

      const avatar = screen.getByLabelText('Alice', { selector: '.si-identity-avatar' })
      fireEvent.mouseOver(avatar)
      fireEvent.mouseEnter(avatar)
      await act(async () => { await vi.advanceTimersByTimeAsync(500) })
      expect(screen.getByRole('dialog')).toBeDefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it.each(['focus', 'hover'] as const)('shows all list-supplied personal fields on %s without a profile request', async trigger => {
    setup()
    expect(mocks.getProfile).not.toHaveBeenCalled()
    const identity = screen.getByLabelText('Alice', { selector: '.si-identity-avatar' })
    if (trigger === 'focus') act(() => identity.focus())
    else {
      fireEvent.mouseOver(identity)
      fireEvent.mouseEnter(identity)
    }
    const card = await screen.findByRole('dialog')
    expect(within(card).getByText('Alice')).toBeDefined()
    expect(within(card).queryByRole('status')).toBeNull()
    await waitFor(() => expect(within(card).getByText('Example')).toBeDefined())
    for (const value of ['E100', 'Engineer', 'P6', '2020-01-02', 'Build tools', 'alice@example.test',
      '555-0100', '1990-01-02', 'Example ethnicity', '@alice.account']) {
      expect(within(card).getByText(value)).toBeDefined()
    }
    expect(card.querySelector('.si-profile-description')?.textContent).toBe('Hello\nWorld')
    expect(card.textContent).toContain('Engineering / Tools\nEngineering / Platform')
    expect(card.textContent).not.toContain('Fallback')
    expect(within(card).getByRole('img').getAttribute('src')).toBe('/registry/alice.png')
    expect(within(card).getByLabelText('女')).toBeDefined()
    expect(within(card).getByLabelText('超级管理员')).toBeDefined()
    expect(Array.from(card.querySelectorAll('dt'), el => el.textContent)).toEqual([
      '部门', '岗位职级', '入职日期', '邮箱',
      '工号', '职务', '职位描述', '手机号',
      '出生日期', '民族',
    ])
  })

  it('reopens the complete card without fetching and updates it when the list changes', async () => {
    const view = setup()
    await focusPublisher()
    expect(screen.getByText('Example')).toBeDefined()
    const identity = screen.getByLabelText('Alice', { selector: '.si-identity-avatar' })
    fireEvent.keyDown(identity, { key: 'Escape' })
    act(() => identity.blur())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    act(() => identity.focus())
    expect(within(await screen.findByRole('dialog')).getByText('Example')).toBeDefined()
    view.rerenderSkill({ ...skill, publisherProfile: { ...full, company: 'Updated company' } })
    expect(screen.getByText('Updated company')).toBeDefined()
    expect(screen.queryByText('Example')).toBeNull()
  })

  it('switches publisher without retaining the previous profile', async () => {
    const view = setup()
    await focusPublisher()
    view.rerenderSkill({ ...skill, id: 8, slug: 'other', ownerId: 'bob',
      publisherProfile: { displayName: 'Bob', company: 'Bob Company' } })
    const card = await focusPublisher('Bob')
    expect(within(card).getByText('Bob Company')).toBeDefined()
    expect(screen.queryByText('Example')).toBeNull()
    expect(screen.queryByText('555-0100')).toBeNull()
  })

  it('drops private fields when logged out even if old list props are still mounted', async () => {
    const view = setup()
    await focusPublisher()
    expect(screen.getByText('555-0100')).toBeDefined()
    mocks.user = null
    view.rerenderSkill({ ...skill, publisherProfile: full })
    const card = await focusPublisher()
    expect(within(card).queryByText('555-0100')).toBeNull()
    expect(within(card).queryByText('Example')).toBeNull()
  })

  it.each(['anonymous', 'builtin', 'missing'] as const)('uses the summary name and avatar for %s', async mode => {
    if (mode === 'anonymous') mocks.user = null
    setup({ ...skill, ownerId: mode === 'builtin' ? 'builtin-skill-publisher' : skill.ownerId,
      publisherProfile: mode === 'missing' ? undefined : full })
    const card = await focusPublisher()
    expect(within(card).getByText('Alice')).toBeDefined()
    expect(within(card).getByRole('img').getAttribute('src')).toBe('/registry/summary.png')
    expect(within(card).queryByText('Example')).toBeNull()
  })

  it('passes raw fields to semi-intl and keeps the legacy department when paths are empty', () => {
    const card = getPublisherProfile({ displayName: ' Alice ', department: ' Tools ', departmentPaths: [' '],
      phone: ' ', email: '', company: ' ', bio: '\n' })
    expect(card.department).toBe(' Tools ')
    expect(card.phone).toBe(' ')
    expect(card.name).toBe(' Alice ')
    expect(card.company).toBe(' ')
    expect(card.description).toBe('\n')
    expect(card).not.toHaveProperty('fields')
    expect(card).not.toHaveProperty('badges')
  })
})
