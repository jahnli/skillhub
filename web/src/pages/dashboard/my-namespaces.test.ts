import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createInstance } from 'i18next'
import type { ReactNode } from 'react'
import type { ManagedNamespace } from '@/api/types'
import en from '@/i18n/locales/en.json'
import zh from '@/i18n/locales/zh.json'

const navigateMock = vi.fn()
const freezeMutateAsync = vi.fn()
const unfreezeMutateAsync = vi.fn()
const archiveMutateAsync = vi.fn()
const restoreMutateAsync = vi.fn()
const deleteMutateAsync = vi.fn()

let mockNamespaces: ManagedNamespace[] = []
let translate = (key: string): string => key

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigateMock,
}))

vi.mock('react-i18next', async () => {
  const actual = await vi.importActual<typeof import('react-i18next')>('react-i18next')
  return {
    ...actual,
    useTranslation: () => ({
      t: (key: string) => translate(key),
    }),
  }
})

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: () => ({ hasRole: () => false }),
}))

vi.mock('@/shared/ui/button', () => ({
  Button: ({ children, ...props }: { children: ReactNode }) => createElement('button', props, children),
}))

vi.mock('@/shared/ui/card', () => ({
  Card: ({ children, ...props }: { children: ReactNode }) => createElement('div', props, children),
}))

vi.mock('@/shared/components/namespace-badge', () => ({
  NamespaceBadge: ({ name }: { name: string }) => createElement('span', null, name),
}))

vi.mock('@/shared/components/empty-state', () => ({
  EmptyState: ({ title, description, action }: { title: string; description: string; action?: ReactNode }) => createElement(
    'section',
    null,
    title,
    description,
    action,
  ),
}))

vi.mock('@/shared/components/confirm-dialog', () => ({
  ConfirmDialog: () => null,
}))

vi.mock('@/shared/components/dashboard-page-header', () => ({
  DashboardPageHeader: ({ title, subtitle, actions }: { title: string; subtitle: string; actions?: ReactNode }) => createElement(
    'header',
    null,
    title,
    subtitle,
    actions,
  ),
}))

vi.mock('@/features/namespace/create-namespace-dialog', () => ({
  CreateNamespaceDialog: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('@/shared/hooks/use-namespace-queries', () => ({
  useArchiveNamespace: () => ({ mutateAsync: archiveMutateAsync }),
  useDeleteNamespace: () => ({ mutateAsync: deleteMutateAsync }),
  useFreezeNamespace: () => ({ mutateAsync: freezeMutateAsync }),
  useMyNamespaces: () => ({ data: mockNamespaces, isLoading: false }),
  useMyNamespacesPage: () => ({
    data: { items: mockNamespaces, total: mockNamespaces.length, page: 0, size: 10 },
    isLoading: false,
  }),
  useRestoreNamespace: () => ({ mutateAsync: restoreMutateAsync }),
  useUnfreezeNamespace: () => ({ mutateAsync: unfreezeMutateAsync }),
}))

vi.mock('@/shared/lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

import { MyNamespacesPage } from './my-namespaces'
import { executeNamespaceAction, resolveNamespaceActionCopy } from './my-namespaces'

function buildNamespace(overrides: Partial<ManagedNamespace> = {}): ManagedNamespace {
  return {
    id: 1,
    slug: 'team-ml',
    displayName: 'Team ML',
    description: 'namespace',
    type: 'TEAM',
    status: 'ACTIVE',
    createdAt: '2026-05-07T00:00:00Z',
    immutable: false,
    canFreeze: false,
    canUnfreeze: false,
    canArchive: false,
    canRestore: false,
    canDelete: false,
    ...overrides,
  }
}

describe('MyNamespacesPage', () => {
  beforeEach(() => {
    navigateMock.mockReset()
    freezeMutateAsync.mockReset()
    unfreezeMutateAsync.mockReset()
    archiveMutateAsync.mockReset()
    restoreMutateAsync.mockReset()
    deleteMutateAsync.mockReset()
    mockNamespaces = []
    translate = (key: string) => key
  })

  it('exports a named component function', () => {
    expect(typeof MyNamespacesPage).toBe('function')
  })

  it.each([
    { language: 'zh', name: '赛美特', description: '平台级公共命名空间', roles: ['成员', '所有者', '管理员'] },
    { language: 'en', name: 'Semi', description: 'Platform-level public namespace', roles: ['MEMBER', 'OWNER', 'ADMIN'] },
  ])('localizes built-in content and roles in $language while preserving team content and slugs', async ({ language, name, description, roles }) => {
    const instance = createInstance()
    await instance.init({ lng: language, fallbackLng: 'en', resources: { en: { translation: en }, zh: { translation: zh } } })
    translate = (key) => instance.t(key)
    mockNamespaces = [
      buildNamespace({ id: 1, type: 'GLOBAL', slug: 'semi', displayName: 'Global', description: 'Platform-level public namespace', currentUserRole: 'MEMBER' }),
      buildNamespace({ id: 2, slug: 'custom-team', displayName: 'Custom Team', description: 'User-provided description', currentUserRole: 'OWNER' }),
      buildNamespace({ id: 3, slug: 'another-team', currentUserRole: 'ADMIN' }),
    ]

    const html = renderToStaticMarkup(createElement(MyNamespacesPage))

    expect(html).toContain(`>${name}</h3>`)
    expect(html).toContain(`>${name}</span>`)
    expect(html).toContain(description)
    expect(html).toContain('@semi')
    expect(html).toContain('Custom Team')
    expect(html).toContain('User-provided description')
    expect(html).toContain('@semi/custom-team')
    for (const role of roles) expect(html).toContain(role)
    if (language === 'zh') {
      expect(html).not.toContain('Platform-level public namespace')
      expect(html).not.toMatch(/\b(MEMBER|OWNER|ADMIN)\b/)
    }
  })

  it('keeps lifecycle actions out of cards even when permitted', () => {
    mockNamespaces = [buildNamespace({ canDelete: true })]

    const html = renderToStaticMarkup(createElement(MyNamespacesPage))

    expect(html).not.toContain('myNamespaces.delete')
    expect(html).not.toContain('myNamespaces.freeze')
    expect(html).toContain('namespaceManagement.enter')
  })

  it('hides the delete action when the namespace is not deletable', () => {
    mockNamespaces = [buildNamespace({ canDelete: false })]

    const html = renderToStaticMarkup(createElement(MyNamespacesPage))

    expect(html).not.toContain('myNamespaces.delete')
  })

  it('routes delete actions to the delete mutation and emits success feedback', async () => {
    const t = (key: string) => key
    const copy = resolveNamespaceActionCopy(t, 'delete', 'Team ML')
    deleteMutateAsync.mockResolvedValueOnce(undefined)
    const success = vi.fn()
    const error = vi.fn()

    await executeNamespaceAction(
      { action: 'delete', slug: 'team-ml', name: 'Team ML' },
      {
        freeze: { mutateAsync: freezeMutateAsync },
        unfreeze: { mutateAsync: unfreezeMutateAsync },
        archive: { mutateAsync: archiveMutateAsync },
        restore: { mutateAsync: restoreMutateAsync },
        delete: { mutateAsync: deleteMutateAsync },
      },
      copy,
      { success, error },
    )

    expect(deleteMutateAsync).toHaveBeenCalledWith({ slug: 'team-ml' })
    expect(success).toHaveBeenCalledWith('myNamespaces.deleteSuccessTitle', 'myNamespaces.deleteSuccessDescription')
    expect(error).not.toHaveBeenCalled()
  })

  it('surfaces delete failures through error feedback and rethrows', async () => {
    const t = (key: string) => key
    const copy = resolveNamespaceActionCopy(t, 'delete', 'Team ML')
    deleteMutateAsync.mockRejectedValueOnce(new Error('blocked'))
    const success = vi.fn()
    const error = vi.fn()

    await expect(executeNamespaceAction(
      { action: 'delete', slug: 'team-ml', name: 'Team ML' },
      {
        freeze: { mutateAsync: freezeMutateAsync },
        unfreeze: { mutateAsync: unfreezeMutateAsync },
        archive: { mutateAsync: archiveMutateAsync },
        restore: { mutateAsync: restoreMutateAsync },
        delete: { mutateAsync: deleteMutateAsync },
      },
      copy,
      { success, error },
    )).rejects.toThrow('blocked')

    expect(error).toHaveBeenCalledWith('myNamespaces.deleteErrorTitle', 'blocked')
    expect(success).not.toHaveBeenCalled()
  })
})
