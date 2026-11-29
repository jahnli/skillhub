// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { components } from '@/api/generated/schema'
import { ApiError } from '@/shared/lib/api-error'
import { GithubRepositoryResults } from './github-repository-results'

const state = vi.hoisted(() => ({ fetch: vi.fn(), navigate: vi.fn() }))
vi.mock('@/api/client', () => ({ fetchJson: (...args: unknown[]) => state.fetch(...args), WEB_API_PREFIX: '/api/web' }))
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => state.navigate,
  useLocation: () => ({ pathname: '/search', searchStr: '?source=github&view=repositories&repositoryId=42&snapshotId=7' }),
  Link: ({ to, search, children, ...props }: { to: string; search?: Record<string, unknown>; children: ReactNode }) =>
    <a href={to + '?' + new URLSearchParams(Object.entries(search ?? {}).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))} {...props}>{children}</a>,
}))
vi.mock('react-i18next', async original => ({ ...await original<typeof import('react-i18next')>(), useTranslation: () => ({
  t: (key: string) => key, i18n: { language: 'en' },
}) }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: { userId: 'viewer' }, isLoading: false }) }))
vi.mock('./github-repository-install', () => ({ GithubRepositoryInstall: ({ repositoryId }: { repositoryId: string }) => <div>install {repositoryId}</div> }))
vi.mock('./github-snapshot-download', () => ({ GithubSnapshotDownload: () => <button>download snapshot</button> }))

const repository = { repositoryId: '42', owner: 'example', name: 'agents', memberCount: 1 }
const member = { id: 1, slug: 'writer', displayName: 'Writer', version: '0.0.0-gabc', syncRevision: 2 }
const detail: components['schemas']['GithubCatalogRepositoryDetail'] = {
  repository, items: [member], total: 1, page: 0, size: 12, selectedSnapshotId: '7',
  snapshots: [{ id: '7', commit: 'a'.repeat(40), capturedAt: '2026-11-29T00:00:00Z', status: 'AVAILABLE', memberCount: 1, availableCount: 1 }],
}
let client: QueryClient
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); vi.clearAllMocks() })
afterEach(() => { cleanup(); client.clear() })
function show(props: Partial<React.ComponentProps<typeof GithubRepositoryResults>> = {}) {
  return render(<QueryClientProvider client={client}><GithubRepositoryResults q="agents" sort="newest" page={0} size={12} {...props} /></QueryClientProvider>)
}

describe('repository browsing inside the market', () => {
  it('opens a repository from the current list page under /search', async () => {
    state.fetch.mockResolvedValue({ items: [repository], total: 30, page: 2, size: 12 } satisfies components['schemas']['GithubCatalogRepositoryPage'])
    show({ page: 2, namespace: 'team-ai', label: 'official' })
    const link = await screen.findByRole('link', { name: 'githubCatalog.viewRepository example/agents' })
    const url = new URL(link.getAttribute('href')!, 'http://localhost')
    expect(url.pathname).toBe('/search')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ source: 'github', view: 'repositories', repositoryId: '42', repositoryPage: '2', page: '0', q: 'agents', namespace: 'team-ai', label: 'official' })
    expect(state.fetch.mock.calls[0][0]).toBe('/api/web/github-repositories?page=2&size=12&q=agents')
  })

  it('keeps snapshot and member searches in market navigation, and returns to the repository list', async () => {
    state.fetch.mockResolvedValue(detail)
    show({ repositoryId: '42', repositoryPage: 2, snapshotId: '7', memberQuery: 'writer' })
    await screen.findByRole('heading', { name: 'agents' })
    expect(screen.getByText('install 42')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'download snapshot' })).toBeTruthy()
    const back = new URL(screen.getByRole('link', { name: 'githubCatalog.backToRepositories' }).getAttribute('href')!, 'http://localhost')
    expect(back.pathname).toBe('/search')
    expect(back.searchParams.get('page')).toBe('2')
    expect(back.searchParams.has('repositoryId')).toBe(false)
    const skill = new URL(screen.getByRole('link', { name: 'githubCatalog.viewSkill Writer' }).getAttribute('href')!, 'http://localhost')
    expect(skill.searchParams.get('version')).toBe(member.version)
    expect(skill.searchParams.get('returnTo')).toContain('/search?source=github&view=repositories')
    fireEvent.change(screen.getByRole('textbox', { name: 'githubCatalog.searchMembers' }), { target: { value: 'planner' } })
    fireEvent.submit(screen.getByRole('textbox', { name: 'githubCatalog.searchMembers' }).closest('form')!)
    expect(state.navigate).toHaveBeenLastCalledWith({ to: '/search', search: expect.objectContaining({ source: 'github', view: 'repositories', repositoryId: '42', snapshotId: '7', memberQuery: 'planner', page: 0 }) })
    fireEvent.keyDown(screen.getByRole('tab', { name: /githubCatalog.repositoryMembers/ }), { key: 'End' })
    expect(state.navigate).toHaveBeenLastCalledWith({ to: '/search', search: expect.objectContaining({ repositoryTab: 'history', repositoryId: '42', snapshotId: '7' }) })
  })

  it('opens historical snapshots without carrying a stale member search or paging', async () => {
    state.fetch.mockResolvedValue(detail)
    show({ repositoryId: '42', repositoryTab: 'history', snapshotId: '7', memberQuery: 'writer' })
    const link = await screen.findByRole('link', { name: 'githubCatalog.repositorySnapshotView' })
    const url = new URL(link.getAttribute('href')!, 'http://localhost')
    expect(url.pathname).toBe('/search')
    expect(url.searchParams.get('snapshotId')).toBe('7')
    expect(url.searchParams.get('page')).toBe('0')
    expect(url.searchParams.has('memberQuery')).toBe(false)
    expect(url.searchParams.has('repositoryTab')).toBe(false)
  })

  it('shows an unavailable repository separately from an empty list', async () => {
    state.fetch.mockRejectedValue(new ApiError('missing', 404))
    show({ repositoryId: '42' })
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('githubCatalog.repositoryUnavailable'))
    expect(screen.queryByText('githubCatalog.repositoryEmpty')).toBeNull()
  })
})
