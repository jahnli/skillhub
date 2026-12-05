// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TFunction } from 'i18next'
import type { SkillPublisherProfile, SkillSummary, User } from '@/api/types'
import { getPublisherHoverCard, SkillPublisher } from './skill-publisher'

const mocks = vi.hoisted(() => ({ getProfile: vi.fn(), user: null as User | null }))
vi.mock('@/api/client', () => ({
  buildApiUrl: (url: string) => `/registry${url}`,
  skillPublisherApi: { getProfile: mocks.getProfile },
}))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: mocks.user }) }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key }),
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
const clients: QueryClient[] = []

function setup(initialSkill = skill) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(client)
  const element = (item: SkillSummary) => <QueryClientProvider client={client}>
    <SkillPublisher skill={item} name={item.ownerId === 'bob' ? 'Bob' : 'Alice'} />
  </QueryClientProvider>
  const view = render(element(initialSkill))
  return { ...view, rerenderSkill: (item: SkillSummary) => view.rerender(element(item)) }
}

async function focusPublisher(name = 'Alice') {
  const identity = screen.getByText(name).closest<HTMLElement>('.si-identity-inline')!
  act(() => identity.focus())
  return screen.findByRole('dialog')
}

beforeEach(() => {
  mocks.getProfile.mockReset()
  mocks.user = { userId: 'viewer', displayName: 'Viewer', platformRoles: ['USER'] }
})
afterEach(() => { cleanup(); clients.splice(0).forEach(client => client.clear()) })

describe('publisher directory card', () => {
  it('loads on first focus and renders every saved personal field, using the API base for images', async () => {
    let resolve!: (value: SkillPublisherProfile) => void
    mocks.getProfile.mockReturnValue(new Promise<SkillPublisherProfile>(done => { resolve = done }))
    setup()
    expect(mocks.getProfile).not.toHaveBeenCalled()
    const opening = focusPublisher()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(mocks.getProfile).toHaveBeenCalledWith('team', 'demo', 7, expect.any(AbortSignal)))
    await act(async () => resolve(full))
    const card = await opening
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
    expect(within(card).getByLabelText('profile.casdoor.genderFemale')).toBeDefined()
    expect(within(card).getByLabelText('adminUsers.roleSuperAdmin')).toBeDefined()
    expect(Array.from(card.querySelectorAll('dt'), el => el.textContent)).toEqual([
      'profile.department', 'profile.casdoor.jobLevel', 'profile.casdoor.hireDate', 'profile.email',
      'profile.employeeNumber', 'profile.jobTitle', 'profile.casdoor.jobDescription', 'profile.phone',
      'profile.casdoor.birthday', 'profile.casdoor.ethnicity',
    ])
  })

  it('reuses the profile cache when the card is reopened', async () => {
    mocks.getProfile.mockResolvedValue(full)
    setup()
    await focusPublisher()
    await screen.findByText('Example')
    const identity = document.querySelector<HTMLElement>('.si-identity-inline')!
    fireEvent.keyDown(identity, { key: 'Escape' })
    act(() => identity.blur())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    act(() => identity.focus())
    await screen.findByRole('dialog')
    expect(mocks.getProfile).toHaveBeenCalledTimes(1)
  })

  it('keeps only the identity on failure and retries on reopening without an error message', async () => {
    mocks.getProfile.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValue(full)
    setup()
    const card = await focusPublisher()
    await waitFor(() => expect(within(card).queryByRole('status')).toBeNull())
    expect(within(card).queryByRole('alert')).toBeNull()
    expect(card.textContent).toBe('Alice')
    const identity = document.querySelector<HTMLElement>('.si-identity-inline')!
    fireEvent.keyDown(identity, { key: 'Escape' })
    act(() => identity.blur())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    act(() => identity.focus())
    await screen.findByText('Example')
    expect(mocks.getProfile).toHaveBeenCalledTimes(2)
  })

  it('does not display a previous publisher when its late response arrives after switching skills', async () => {
    let resolve!: (value: SkillPublisherProfile) => void
    mocks.getProfile.mockReturnValueOnce(new Promise<SkillPublisherProfile>(done => { resolve = done }))
      .mockResolvedValue({ displayName: 'Bob', company: 'Bob Company' })
    const view = setup()
    const identity = screen.getByText('Alice').closest<HTMLElement>('.si-identity-inline')!
    act(() => identity.focus())
    await waitFor(() => expect(mocks.getProfile).toHaveBeenCalledTimes(1))
    view.rerenderSkill({ ...skill, id: 8, slug: 'other', ownerId: 'bob' })
    await focusPublisher('Bob')
    await screen.findByText('Bob Company')
    await act(async () => resolve(full))
    expect(screen.queryByText('Example')).toBeNull()
    expect(screen.getByText('Bob Company')).toBeDefined()
  })

  it('isolates the cache by viewer and drops private fields when logged out', async () => {
    mocks.getProfile.mockResolvedValue(full)
    const view = setup()
    await focusPublisher()
    await screen.findByText('Example')
    mocks.getProfile.mockResolvedValue({ displayName: 'Alice', company: 'New viewer result' })
    mocks.user = { userId: 'another-viewer', displayName: 'Other', platformRoles: ['USER'] }
    view.rerenderSkill(skill)
    await focusPublisher()
    await screen.findByText('New viewer result')
    expect(screen.queryByText('Example')).toBeNull()
    expect(mocks.getProfile).toHaveBeenCalledTimes(2)
    mocks.user = null
    view.rerenderSkill(skill)
    expect(screen.queryByText('New viewer result')).toBeNull()
    expect(screen.queryByText('555-0100')).toBeNull()
  })

  it.each([null, 'builtin'] as const)('keeps anonymous/system previews without requesting profiles (%s)', async mode => {
    if (mode === null) mocks.user = null
    setup(mode === 'builtin' ? { ...skill, ownerId: 'builtin-skill-publisher' } : skill)
    const card = await focusPublisher()
    expect(within(card).getByText('Alice')).toBeDefined()
    expect(mocks.getProfile).not.toHaveBeenCalled()
  })

  it('passes raw fields to semi-intl and keeps the legacy department when paths are empty', () => {
    const t = ((key: string) => key) as TFunction
    const card = getPublisherHoverCard({ displayName: ' Alice ', department: ' Tools ', departmentPaths: [' '],
      phone: ' ', email: '', company: ' ', bio: '\n' }, t)
    expect(card.fields).toContainEqual({ key: 'department', label: 'profile.department', value: ' Tools ' })
    expect(card.fields).toContainEqual({ key: 'phone', label: 'profile.phone', value: ' ' })
    expect(card.fields).toHaveLength(10)
    expect(card.name).toBe('Alice')
    expect(card.company).toBe('')
    expect(card.description).toBe('')
  })
})
