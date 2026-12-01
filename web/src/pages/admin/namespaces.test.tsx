/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdminNamespace } from '@/api/types'
import { AdminNamespacesPage } from './namespaces'

const state = vi.hoisted(() => ({ items: [] as AdminNamespace[], remove: vi.fn(), success: vi.fn(), error: vi.fn() }))
vi.mock('react-i18next', async () => ({
  ...await vi.importActual<typeof import('react-i18next')>('react-i18next'),
  useTranslation: () => ({ t: (key: string, values?: Record<string, unknown>) => key + (values?.name ? ` ${values.name}` : ''), i18n: { language: 'en' } }),
}))
vi.mock('@/shared/lib/toast', () => ({ toast: { success: state.success, error: state.error } }))
vi.mock('@/features/admin/use-admin-namespaces', () => ({
  useAdminNamespaces: () => ({ data: { items: state.items, total: state.items.length }, isLoading: false }),
  useAdminNamespace: (slug: string) => ({ data: state.items.find(item => item.slug === slug) }),
  useAdminNamespaceMembers: () => ({ data: { items: [], total: 0 } }),
  useAdminNamespaceMemberCandidates: () => ({ data: [] }),
  useDeleteAdminNamespace: () => ({ mutateAsync: state.remove }),
  useAdminNamespaceLifecycleAction: () => ({ mutateAsync: vi.fn() }),
  useAddAdminNamespaceMember: () => ({ mutateAsync: vi.fn() }),
  useUpdateAdminNamespaceMemberRole: () => ({ mutateAsync: vi.fn() }),
  useRemoveAdminNamespaceMember: () => ({ mutateAsync: vi.fn() }),
  useTransferAdminNamespaceOwnership: () => ({ mutateAsync: vi.fn() }),
}))

function namespace(slug = 'team-a', canDelete = true): AdminNamespace {
  return { id: 1, slug, displayName: slug, type: canDelete ? 'TEAM' : 'GLOBAL', status: 'ACTIVE', createdAt: '',
    stats: { memberCount: 1, skillCount: 0 },
    permissions: { platformOverride: true, immutable: !canDelete, canManageMembers: false, canGovernNamespace: canDelete,
      canPublish: false, canTransferOwnership: false, canFreeze: canDelete, canUnfreeze: false, canArchive: canDelete, canRestore: false, canDelete } }
}
beforeEach(() => { vi.clearAllMocks(); state.items = [namespace()] })
afterEach(cleanup)
const requestDelete = () => fireEvent.click(screen.getByRole('button', { name: 'myNamespaces.delete' }))
const confirmDelete = () => fireEvent.click(screen.getByRole('dialog').querySelector('[data-analytics-id="admin.namespace.delete.confirm"]')!)

describe('super administrator namespace deletion', () => {
  it('requires confirmation and cancellation leaves the namespace intact', () => {
    render(<AdminNamespacesPage />)
    requestDelete()
    expect(screen.getByRole('dialog').textContent).toContain('team-a')
    expect(state.remove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'dialog.cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(state.remove).not.toHaveBeenCalled()
  })

  it('deletes after confirmation and clears the selected detail', async () => {
    state.remove.mockImplementation(async () => { state.items = [] })
    render(<AdminNamespacesPage />)
    requestDelete(); confirmDelete()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(state.remove).toHaveBeenCalledExactlyOnceWith({ slug: 'team-a' })
    expect(screen.queryByRole('button', { name: 'myNamespaces.delete' })).toBeNull()
    expect(state.success).toHaveBeenCalled()
  })

  it('shows rejection and leaves the dialog open for retry', async () => {
    state.remove.mockRejectedValue(new Error('has dependencies'))
    render(<AdminNamespacesPage />)
    requestDelete(); confirmDelete()
    await waitFor(() => expect(state.error).toHaveBeenCalledWith('myNamespaces.deleteErrorTitle', 'has dependencies'))
    expect(screen.queryByRole('dialog')).not.toBeNull()
    expect(state.success).not.toHaveBeenCalled()
  })

  it('blocks repeat submission while deletion is pending', async () => {
    let resolve!: () => void
    state.remove.mockReturnValue(new Promise<void>(done => { resolve = done }))
    render(<AdminNamespacesPage />)
    requestDelete(); confirmDelete()
    expect((screen.getByRole('button', { name: 'dialog.processing' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'dialog.processing' }))
    expect(state.remove).toHaveBeenCalledTimes(1)
    await act(async () => { state.items = []; resolve() })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('disables deletion for the system namespace', () => {
    state.items = [namespace('semi', false)]
    render(<AdminNamespacesPage />)
    const button = screen.getByRole('button', { name: 'myNamespaces.delete' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
