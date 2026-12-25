/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from '@/i18n/locales/en.json'
import { SkillLikes } from './skill-likes'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), user: { userId: 'user-a' } as { userId: string } | null }))
vi.mock('@/api/client', () => ({ fetchJson: mocks.fetch, WEB_API_PREFIX: '/api/web', getCsrfHeaders: () => ({ 'X-XSRF-TOKEN': 'test' }), buildApiUrl: (url: string) => url }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: mocks.user, isLoading: false }) }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({
  i18n: { language: 'en' },
  t: (key: string, values: Record<string, unknown> = {}) => {
    const text = en.skillLikes[key.replace('skillLikes.', '') as keyof typeof en.skillLikes] ?? key
    return Object.entries(values).reduce((result, [name, value]) => result.replace(`{{${name}}}`, String(value)), text)
  },
}) }))

const login = vi.fn()
let client: QueryClient
let liked: boolean
let count: number
const people = Array.from({ length: 21 }, (_, index) => ({
  id: index + 1, displayName: `Person ${index + 1}`, avatarUrl: null, likedAt: '2026-12-10T01:00:00Z',
  profile: { displayName: `Person ${index + 1}`, company: 'Example Company', departmentPaths: ['Engineering / Tools'],
    hireDate: '2020-01-02', phone: '555-0100', birthday: '1990-01-02',
    jobTitle: 'Engineer', jobLevel: 'P6', email: `person${index + 1}@example.test`, username: `person.${index + 1}`, platformRoles: ['USER'] },
}))

function mount(canInteract = true) {
  return render(<QueryClientProvider client={client}><SkillLikes skillId={10} canInteract={canInteract} onRequireLogin={login} /></QueryClientProvider>)
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  mocks.user = { userId: 'user-a' }
  liked = false
  count = 21
  login.mockReset()
  mocks.fetch.mockReset().mockImplementation(async (url: string, options?: RequestInit) => {
    if (options?.method) { liked = options.method === 'PUT'; count += liked ? 1 : -1; return undefined }
    if (url.includes('/users?')) {
      const page = Number(new URL(url, 'http://localhost').searchParams.get('page'))
      return { items: people.slice(page * 20, (page + 1) * 20), total: count, page, size: 20 }
    }
    return { total: count, liked, recentUsers: people.slice(0, 5) }
  })
})
afterEach(() => { cleanup(); client.clear(); vi.unstubAllGlobals() })

describe('skill likes', () => {
  it('opens an individual semi-intl profile on focus without loading the full list', async () => {
    mount()
    const avatar = await screen.findByRole('button', { name: "View Person 2's profile" })
    act(() => avatar.focus())
    const card = await screen.findByRole('dialog', { name: "View Person 2's profile" })
    expect(within(card).getByText('Person 2')).toBeTruthy()
    expect(within(card).getByText('Example Company')).toBeTruthy()
    expect(within(card).getByText('Engineering / Tools')).toBeTruthy()
    expect(within(card).getByText('Engineer')).toBeTruthy()
    expect(within(card).getByText('P6')).toBeTruthy()
    for (const text of ['2020-01-02', '555-0100', '1990-01-02']) {
      expect(within(card).queryByText(text)).toBeNull()
    }
    expect(within(card).getByText('person2@example.test')).toBeTruthy()
    expect(card.getAttribute('data-comp')).toContain('semi-intl/avatar/')
    expect(within(card).queryByText('Person 1')).toBeNull()
    expect(mocks.fetch.mock.calls.some(([url]) => url.includes('/users?'))).toBe(false)
    fireEvent.keyDown(avatar, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('does not render directory details for an anonymous viewer even if a response contains them', async () => {
    mocks.user = null
    mount()
    const avatar = await screen.findByRole('button', { name: "View Person 2's profile" })
    act(() => avatar.focus())
    const card = await screen.findByRole('dialog', { name: "View Person 2's profile" })
    expect(within(card).getByText('Person 2')).toBeTruthy()
    expect(within(card).queryByText('person2@example.test')).toBeNull()
    expect(within(card).queryByText('Engineering / Tools')).toBeNull()
  })

  it('drops an open directory card when the viewer signs out', async () => {
    const view = mount()
    const avatar = await screen.findByRole('button', { name: "View Person 2's profile" })
    act(() => avatar.focus())
    expect(await screen.findByText('person2@example.test')).toBeTruthy()
    mocks.user = null
    view.rerender(<QueryClientProvider client={client}><SkillLikes skillId={10} canInteract onRequireLogin={login} /></QueryClientProvider>)
    await waitFor(() => expect(screen.queryByText('person2@example.test')).toBeNull())
    const anonymousAvatar = await screen.findByRole('button', { name: "View Person 2's profile" })
    act(() => anonymousAvatar.focus())
    const card = await screen.findByRole('dialog', { name: "View Person 2's profile" })
    expect(within(card).queryByText('person2@example.test')).toBeNull()
  })

  it('keeps the list accessible separately when every recent avatar links to Feishu', async () => {
    const person = { ...people[0], profile: { ...people[0].profile, feishuOpenId: 'ou_one' } }
    mocks.fetch.mockResolvedValueOnce({ total: 1, liked: false, recentUsers: [person] })
    mount()
    const avatar = await screen.findByRole('link', { name: 'Person 1' })
    expect(avatar.getAttribute('href')).toBe('https://applink.feishu.cn/client/chat/open?openId=ou_one')
    fireEvent.click(avatar)
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Likes (1)' }))
    const dialog = await screen.findByRole('dialog', { name: /^Likes\s*1$/ })
    expect(await within(dialog).findByText('Person 1')).toBeTruthy()
  })

  it('keeps the full list reachable from a single avatar and restores its focus', async () => {
    count = 1
    mocks.fetch.mockImplementation(async (url: string) => url.includes('/users?')
      ? { items: people.slice(0, 1), total: 1, page: 0, size: 20 }
      : { total: 1, liked: false, recentUsers: people.slice(0, 1) })
    mount()
    const avatar = await screen.findByRole('button', { name: "View Person 1's profile" })
    expect(screen.queryByRole('button', { name: 'Likes (1)' })).toBeNull()
    fireEvent.click(avatar)
    const dialog = await screen.findByRole('dialog', { name: /^Likes\s*1$/ })
    expect(await within(dialog).findByText('Person 1')).toBeTruthy()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Likes\s*1$/ })).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(avatar))
  })

  it('likes and unlikes, then refreshes authoritative state and count', async () => {
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Like' }))
    expect((await screen.findByRole('button', { name: 'Unlike' })).getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 22 }))
    fireEvent.click(screen.getByRole('button', { name: 'Unlike' }))
    await screen.findByRole('button', { name: 'Like' })
    await waitFor(() => expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 21 }))
    expect(mocks.fetch).toHaveBeenCalledWith('/api/web/skills/10/like', expect.objectContaining({ method: 'DELETE' }))
  })

  it('shows immediate feedback while a slow write is pending, without replaying on success', async () => {
    let finishWrite: () => void = () => {}
    const normal = mocks.fetch.getMockImplementation()!
    mocks.fetch.mockImplementation((url, options) => options?.method
      ? new Promise(resolve => { finishWrite = () => resolve(normal(url, options)) })
      : normal(url, options))
    const view = mount()
    const button = await screen.findByRole('button', { name: 'Like' })
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('true'))
    expect(button.getAttribute('aria-pressed')).toBe('true')
    const feedback = view.container.querySelector('.skill-like-burst')
    expect(feedback).not.toBeNull()
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 21 })
    fireEvent.click(button)
    expect(mocks.fetch.mock.calls.filter(([, options]) => options?.method)).toHaveLength(1)
    await act(async () => finishWrite())
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('false'))
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 22 })
    expect(view.container.querySelector('.skill-like-burst')).toBe(feedback)
  })

  it('prompts anonymous visitors to log in without sending a write', async () => {
    mocks.user = null
    mount()
    fireEvent.click(await screen.findByRole('button', { name: 'Like' }))
    expect(login).toHaveBeenCalledOnce()
    expect(mocks.fetch.mock.calls.every(([, options]) => !options?.method)).toBe(true)
  })

  it('allows reversing a confirmed like while refresh is slow and ignores the cancelled response', async () => {
    const normal = mocks.fetch.getMockImplementation()!
    let finishRefresh: (value: unknown) => void = () => {}
    let refreshSignal: AbortSignal | undefined
    let summaryReads = 0
    mocks.fetch.mockImplementation((url, options) => {
      if (!options?.method && !url.includes('/users?') && ++summaryReads === 2) {
        refreshSignal = options?.signal
        return new Promise(resolve => { finishRefresh = resolve })
      }
      return normal(url, options)
    })
    mount()
    const button = await screen.findByRole('button', { name: 'Like' })
    fireEvent.click(button)
    await waitFor(() => expect(summaryReads).toBe(2))
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 22 })
    fireEvent.click(button)
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledWith('/api/web/skills/10/like', expect.objectContaining({ method: 'DELETE' })))
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('false'))
    expect(refreshSignal?.aborted).toBe(true)
    await act(async () => finishRefresh({ liked: true, total: 999, recentUsers: people.slice(0, 5) }))
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 21 })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps a confirmed like usable if its background refresh fails', async () => {
    const normal = mocks.fetch.getMockImplementation()!
    let summaryReads = 0
    mocks.fetch.mockImplementation((url, options) => {
      if (!options?.method && !url.includes('/users?') && ++summaryReads > 1) return Promise.reject(new Error('offline'))
      return normal(url, options)
    })
    mount()
    const button = await screen.findByRole('button', { name: 'Like' })
    fireEvent.click(button)
    await waitFor(() => expect(client.getQueryState(['skill-likes', 10, 'user-a', 'summary'])?.status).toBe('error'))
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
    expect(screen.getByRole('button', { name: 'Unlike' })).toBe(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 22 })
  })

  it.each([false, true])('immediately withdraws a like and restores the server state on failure=%s', async (fails) => {
    liked = true
    let finishWrite: () => void = () => {}
    const normal = mocks.fetch.getMockImplementation()!
    mocks.fetch.mockImplementation((url, options) => options?.method
      ? new Promise((resolve, reject) => {
        finishWrite = () => fails ? reject(new Error('offline')) : resolve(normal(url, options))
      }) : normal(url, options))
    mount()
    const button = await screen.findByRole('button', { name: 'Unlike' })
    fireEvent.click(button)
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('true'))
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 21 })
    fireEvent.click(button)
    expect(mocks.fetch.mock.calls.filter(([, options]) => options?.method)).toHaveLength(1)
    await act(async () => finishWrite())
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('false'))
    expect(button.getAttribute('aria-pressed')).toBe(String(fails))
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: fails ? 21 : 20 })
    expect(screen.queryByRole('alert') !== null).toBe(fails)
  })

  it('prevents duplicate clicks and shows failed writes without changing the count', async () => {
    let rejectWrite: (error: Error) => void = () => {}
    const normal = mocks.fetch.getMockImplementation()!
    mocks.fetch.mockImplementation((url, options) => options?.method ? new Promise((_, reject) => { rejectWrite = reject }) : normal(url, options))
    mount()
    const button = await screen.findByRole('button', { name: 'Like' })
    fireEvent.click(button)
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(true))
    expect(button.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button)
    expect(mocks.fetch.mock.calls.filter(([, options]) => options?.method)).toHaveLength(1)
    rejectWrite(new Error('offline'))
    expect((await screen.findByRole('alert')).textContent).toContain('Could not save')
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toMatchObject({ total: 21 })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(document.querySelector('.skill-like-burst')).toBeNull()
  })

  it('opens the real dialog, paginates names and dates, and closes with Escape', async () => {
    mount()
    const trigger = await screen.findByRole('button', { name: "View Person 1's profile" })
    trigger.focus()
    fireEvent.click(trigger)
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Person 20')).toBeTruthy()
    expect(dialog.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-10T01:00:00Z')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }))
    expect(await within(dialog).findByText('Person 21')).toBeTruthy()
    expect(within(dialog).queryByText('Person 1')).toBeNull()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('does not display another account’s cached like state', async () => {
    client.setQueryData(['skill-likes', 10, 'user-a', 'summary'], { liked: true, total: 999, recentUsers: [] })
    mocks.user = { userId: 'user-b' }
    mount()
    await screen.findByRole('button', { name: 'Like' })
    expect(screen.queryByRole('button', { name: 'Likes (999)' })).toBeNull()
  })

  it('allows withdrawing an existing like when interaction becomes unavailable', async () => {
    liked = true
    mount(false)
    const button = await screen.findByRole('button', { name: 'Unlike' })
    expect(button.hasAttribute('disabled')).toBe(false)
    fireEvent.click(button)
    expect((await screen.findByRole('button', { name: 'Like' })).hasAttribute('disabled')).toBe(true)
  })

  it('ignores a previous account’s response arriving after an account switch', async () => {
    let finishPrevious: (value: unknown) => void = () => {}
    const normal = mocks.fetch.getMockImplementation()!
    mocks.fetch.mockImplementationOnce(() => new Promise((resolve) => { finishPrevious = resolve }))
    const view = mount()
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledOnce())
    mocks.user = { userId: 'user-b' }
    mocks.fetch.mockImplementation(normal)
    view.rerender(<QueryClientProvider client={client}><SkillLikes skillId={10} canInteract onRequireLogin={login} /></QueryClientProvider>)
    await screen.findByRole('button', { name: 'Like' })
    finishPrevious({ liked: true, total: 999, recentUsers: [] })
    await act(async () => {})
    expect(client.getQueryData(['skill-likes', 10, 'user-a', 'summary'])).toBeUndefined()
    expect(screen.queryByRole('button', { name: 'Likes (999)' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Like' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('shows only the like button when nobody has liked the skill', async () => {
    count = 0
    mocks.fetch.mockImplementation(async (url: string) => url.includes('/users?')
      ? { items: [], total: 0, page: 0, size: 20 }
      : { total: 0, liked: false, recentUsers: [] })
    mount()
    await screen.findByRole('button', { name: 'Like' })
    expect(screen.queryByRole('button', { name: 'Likes (0)' })).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a load error rather than a misleading zero', async () => {
    mocks.fetch.mockRejectedValue(new Error('forbidden'))
    mount()
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load likes')
    expect(screen.queryByText('0 likes')).toBeNull()
  })
})
