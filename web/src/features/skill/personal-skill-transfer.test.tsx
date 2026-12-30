/** @vitest-environment jsdom */
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'
import zh from '@/i18n/locales/zh.json'
import { SkillHandoverDialog } from './skill-handover-dialog'
import { SkillHandoverPanel } from './skill-handover-panel'

const api = vi.hoisted(() => ({ capabilities: vi.fn(), forSkill: vi.fn(), searchRecipients: vi.fn(), start: vi.fn(), transfer: vi.fn() }))
vi.mock('@/api/handover', () => ({ handoverApi: api }))
vi.mock('@/shared/lib/toast', () => ({ toast: { success: vi.fn() } }))

const conflict = '接收人在命名空间 global 中已拥有同名 Skill「demo」。'

async function mount(node: ReactNode) {
  const i18n = createInstance()
  await i18n.init({ lng: 'zh', interpolation: { escapeValue: false }, resources: { zh: { translation: zh } } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<I18nextProvider i18n={i18n}><QueryClientProvider client={client}>{node}</QueryClientProvider></I18nextProvider>)
  return client
}

describe('personal Skill transfer', () => {
  afterEach(() => {
    cleanup()
    vi.resetAllMocks()
  })

  it.each([false, true])('shows the linked copy warning only when it transfers (linked=%s)', async (hasLinkedGlobalCopy) => {
    api.capabilities.mockResolvedValue({ kinds: ['TRANSFER'], hasLinkedGlobalCopy })
    api.forSkill.mockResolvedValue(null)
    api.searchRecipients.mockResolvedValue({ items: [] })
    await mount(<SkillHandoverPanel skillId={17} skillName="demo" enabled />)

    const open = await screen.findByRole('button', { name: '转让个人所有权' })
    const hint = screen.getByText(/可将技能所有权转让给其他用户/)
    expect(hint.textContent).not.toContain('提升')
    expect(hint.textContent?.includes('全局副本')).toBe(hasLinkedGlobalCopy)
    fireEvent.click(open)
    const dialog = await screen.findByRole('dialog', { name: '转让个人所有权' })
    expect(within(dialog).getByText(/你将失去所有者权限/)).toBeTruthy()
    expect(dialog.textContent?.includes('全局副本')).toBe(hasLinkedGlobalCopy)
  })

  it('preserves the selected recipient when the sender dismisses a conflict', async () => {
    api.capabilities.mockResolvedValue({ kinds: ['VOLUNTARY', 'TRANSFER'] })
    api.searchRecipients.mockResolvedValue({ items: [{ userId: 'user-b', displayName: '李明' }] })
    api.transfer.mockRejectedValue(new Error(conflict))
    const close = vi.fn()
    await mount(<SkillHandoverDialog target={{ skillId: 17, skillName: 'demo' }} onClose={close} />)
    fireEvent.click(await screen.findByRole('option', { name: /李明.*user-b/ }))
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByText('交接类型')).toBeNull()
    expect(api.searchRecipients).toHaveBeenCalledWith(17, expect.objectContaining({ kind: 'TRANSFER' }), expect.any(AbortSignal))
    fireEvent.click(screen.getByRole('button', { name: '确认转让' }))
    const failure = await screen.findByRole('dialog', { name: '个人所有权转让失败' })
    expect(api.transfer.mock.calls[0][0]).toEqual({ skillId: 17, toUserId: 'user-b' })
    expect(within(failure).getByText(conflict)).toBeTruthy()
    fireEvent.click(within(failure).getByText('关闭'))
    expect(await screen.findByRole('option', { selected: true })).toBeTruthy()
    expect(close).not.toHaveBeenCalled()
  })

  it('transfers immediately to the selected account without starting a request', async () => {
    api.capabilities.mockResolvedValue({ kinds: ['TRANSFER'] })
    api.searchRecipients.mockResolvedValue({ items: [{ userId: 'user-b', displayName: '李明' }] })
    api.transfer.mockResolvedValue(17)
    const close = vi.fn()
    const client = await mount(<SkillHandoverDialog target={{ skillId: 17, skillName: 'demo' }} onClose={close} />)
    const mySkillsKey = ['skills', 'my', { page: 0, size: 20 }] as const
    client.setQueryData(mySkillsKey, { items: [] })
    fireEvent.click(await screen.findByRole('option', { name: /李明.*user-b/ }))
    expect(screen.getByText(/确认后立即生效/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '确认转让' }))
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(api.transfer).toHaveBeenCalledWith({ skillId: 17, toUserId: 'user-b', reason: undefined })
    expect(api.start).not.toHaveBeenCalled()
    expect(api.searchRecipients).toHaveBeenCalledOnce()
    expect(api.capabilities).toHaveBeenCalledTimes(2)
    expect(client.getQueryState(mySkillsKey)?.isInvalidated).toBe(true)
    expect(client.getQueryState(['handover', 'recipients', 17, 'TRANSFER', '', 0])?.isInvalidated).toBe(true)
  })
})
