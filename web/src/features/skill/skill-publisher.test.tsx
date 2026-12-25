// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillPublisherProfile, SkillSummary, User } from '@/api/types'
import { getPublisherProfile, SkillDetailPublisher, SkillPublisher } from './skill-publisher'

const mocks = vi.hoisted(() => ({ getProfile: vi.fn(), user: null as User | null, authLoading: false }))
vi.mock('@/api/client', () => ({
  buildApiUrl: (url: string) => `/registry${url}`,
  skillPublisherApi: { getProfile: mocks.getProfile },
}))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: mocks.user, isLoading: mocks.authLoading }) }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }),
}))

const skill: SkillSummary = {
  id: 7, namespace: 'team', slug: 'demo', displayName: 'Demo', ownerId: 'alice',
  downloadCount: 0, starCount: 0, canSubmitPromotion: false,
  updatedAt: '2026-12-05T00:00:00Z',
}
const full: SkillPublisherProfile = {
  displayName: 'Alice', feishuOpenId: 'ou_alice', avatarUrl: '/alice.png', company: 'Example', department: 'Fallback',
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
  mocks.authLoading = false
  mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['USER'] }
})
afterEach(cleanup)

describe('publisher directory card', () => {
  afterEach(() => expect(mocks.getProfile).not.toHaveBeenCalled())

  it('opens Feishu only from the avatar and keeps the parent skill click separate', () => {
    const onClick = vi.fn()
    render(<div onClick={onClick}><SkillPublisher name="Alice" skill={{ ...skill, publisherProfile: full }} /></div>)
    const link = screen.getByRole('link', { name: 'Alice' })
    expect(link.getAttribute('href')).toBe('https://applink.feishu.cn/client/chat/open?openId=ou_alice')
    expect(link.getAttribute('target')).toBe('_blank')
    fireEvent.click(link)
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Alice'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('opens only from the avatar, not from the publisher name or surrounding space', async () => {
    setup()
    vi.useFakeTimers()
    try {
      const name = screen.getByText('Alice')
      const identity = name.closest<HTMLElement>('.si-identity')!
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

  it.each(['focus', 'hover'] as const)('shows all list-supplied personal fields to super admins on %s without a profile request', async trigger => {
    mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['SUPER_ADMIN'] }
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

  it.each(['USER', 'USER_ADMIN', 'AUDITOR', 'SKILL_ADMIN'])('hides private fields after switching to %s with the same cached profile', async role => {
    mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['SUPER_ADMIN'] }
    const view = setup()
    const card = await focusPublisher()
    expect(within(card).getByText('555-0100')).toBeDefined()
    mocks.user = { ...mocks.user, platformRoles: [role] }
    view.rerenderSkill({ ...skill, publisherProfile: full })
    expect(within(screen.getByRole('dialog')).getByText('alice@example.test')).toBeDefined()
    for (const text of ['入职日期', '手机号', '出生日期', '2020-01-02', '555-0100', '1990-01-02']) {
      expect(screen.queryByText(text)).toBeNull()
    }
  })

  it('drops private fields when logged out even if old list props are still mounted', async () => {
    mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['SUPER_ADMIN'] }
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
    expect(screen.queryByRole('link')).toBeNull()
    const card = await focusPublisher()
    expect(within(card).getByText('Alice')).toBeDefined()
    expect(within(card).getByRole('img').getAttribute('src')).toBe('/registry/summary.png')
    expect(within(card).queryByText('Example')).toBeNull()
  })

  it('passes raw fields to semi-intl and keeps the legacy department when paths are empty', () => {
    const card = getPublisherProfile({ displayName: ' Alice ', department: ' Tools ', departmentPaths: [' '],
      phone: ' ', email: '', company: ' ', bio: '\n' }, ['SUPER_ADMIN'])
    expect(card.department).toBe(' Tools ')
    expect(card.phone).toBe(' ')
    expect(card.name).toBe(' Alice ')
    expect(card.company).toBe(' ')
    expect(card.description).toBe('\n')
    expect(card).not.toHaveProperty('fields')
    expect(card).not.toHaveProperty('badges')
  })
})


describe('skill detail publisher', () => {
  const detail = { ...skill, ownerDisplayName: 'Alice' }
  const client = new QueryClient()

  function renderPublisher(item = detail) {
    return <QueryClientProvider client={client}><SkillDetailPublisher skill={item} /></QueryClientProvider>
  }

  afterEach(() => client.clear())

  it('reserves the avatar without showing initials while authentication and the photo URL are pending', async () => {
    mocks.user = null
    mocks.authLoading = true
    const view = render(renderPublisher())
    expect(screen.getByText('Alice')).toBeDefined()
    expect(screen.getByText('A').closest('.invisible')).not.toBeNull()
    expect(mocks.getProfile).not.toHaveBeenCalled()

    mocks.authLoading = false
    mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['USER'] }
    mocks.getProfile.mockResolvedValueOnce(full)
    view.rerender(renderPublisher())
    expect(screen.getByText('A').closest('.invisible')).not.toBeNull()
    const photo = await screen.findByAltText('Alice')
    expect(photo.getAttribute('src')).toBe('/registry/alice.png')
    expect(photo.closest('.invisible')).toBeNull()
    expect(photo.closest('a')?.getAttribute('href')).toBe('https://applink.feishu.cn/client/chat/open?openId=ou_alice')
    expect(screen.queryByText('A')).toBeNull()
  })

  it.each(['missing', 'failed'])('shows initials after a %s publisher photo lookup', async mode => {
    if (mode === 'failed') mocks.getProfile.mockRejectedValueOnce(new Error('unavailable'))
    else mocks.getProfile.mockResolvedValueOnce({ displayName: 'Alice' })
    render(renderPublisher())
    await waitFor(() => expect(screen.getByText('A').closest('.invisible')).toBeNull())
    expect(mocks.getProfile).toHaveBeenCalledTimes(1)
  })

  it('uses the profile avatar and isolates an in-flight response when the viewer changes', async () => {
    let finishPreviousRequest: (profile: SkillPublisherProfile) => void = () => {}
    const previousRequest = new Promise<SkillPublisherProfile>(resolve => { finishPreviousRequest = resolve })
    mocks.getProfile.mockReturnValueOnce(previousRequest).mockResolvedValueOnce({ displayName: 'Alice', avatarUrl: '/new.png' })
    const view = render(renderPublisher())
    expect(screen.getByText('Alice')).toBeDefined()
    expect(mocks.getProfile).toHaveBeenCalledWith('team', 'demo', 7, expect.any(AbortSignal))
    const signal = mocks.getProfile.mock.calls[0][3] as AbortSignal

    mocks.user = { userId: 'another-viewer', displayName: 'Another viewer', platformRoles: ['USER'] }
    view.rerender(renderPublisher())
    await waitFor(() => expect(screen.getByAltText('Alice').getAttribute('src')).toBe('/registry/new.png'))
    expect(signal.aborted).toBe(true)
    await act(async () => { finishPreviousRequest(full); await previousRequest })
    const card = await focusPublisher()
    expect(within(card).getByRole('img').getAttribute('src')).toBe('/registry/new.png')
    expect(within(card).queryByText('555-0100')).toBeNull()

    mocks.user = null
    view.rerender(renderPublisher())
    expect(screen.queryByAltText('Alice')).toBeNull()
    expect(screen.getByText('Alice')).toBeDefined()
    expect(mocks.getProfile).toHaveBeenCalledTimes(2)
  })

  it.each(['anonymous', 'builtin'] as const)('keeps the fallback identity without a request for %s', mode => {
    if (mode === 'anonymous') mocks.user = null
    render(renderPublisher(mode === 'builtin' ? { ...detail, ownerId: 'builtin-skill-publisher' } : detail))
    const name = mode === 'builtin' ? 'skillCard.builtinPublisher' : 'Alice'
    expect(screen.getByText(name)).toBeDefined()
    expect(screen.getByRole('img', { name }).tagName).toBe('SPAN')
    expect(mocks.getProfile).not.toHaveBeenCalled()
  })
})
