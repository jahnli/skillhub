/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SkillCard } from './skill-card'
import type { SkillSummary } from '@/api/types'

const mocks = vi.hoisted(() => ({ writeText: vi.fn(), error: vi.fn() }))
vi.mock('react-i18next', async importOriginal => ({ ...await importOriginal<typeof import('react-i18next')>(), useTranslation: () => ({
  t: (key: string, values?: { name?: string }) => values?.name ? `${key}: ${values.name}` : key,
  i18n: { language: 'en' },
}) }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/features/social/use-star', () => ({ useStarredIdSet: () => ({ starredIds: new Set() }) }))
vi.mock('sonner', () => ({ toast: { error: mocks.error } }))

const skill: SkillSummary = {
  id: 1, slug: 'writer', displayName: '中文 Writer', namespace: 'semi',
  downloadCount: 0, starCount: 0, ratingCount: 0, canSubmitPromotion: false,
  updatedAt: '2026-11-30T00:00:00Z',
}

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals() })

describe('skill card coordinate copy', () => {
  it.each(['market', 'default'] as const)('copies the namespace and slug instead of the display name without opening the %s card', async variant => {
    vi.stubGlobal('navigator', { clipboard: { writeText: mocks.writeText } })
    mocks.writeText.mockResolvedValue(undefined)
    const open = vi.fn()
    render(<SkillCard skill={skill} variant={variant} onClick={open} />)
    const copy = screen.getByRole('button', { name: 'skillDetail.copyCoordinate: @semi/writer' })
    fireEvent.keyDown(copy, { key: 'Enter' })
    fireEvent.keyDown(copy, { key: ' ' })
    fireEvent.click(copy)
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('copyButton.copied'))
    expect(mocks.writeText).toHaveBeenCalledExactlyOnceWith('@semi/writer')
    expect(open).not.toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('link'), { key: 'Enter' })
    fireEvent.click(screen.getByRole('heading', { name: '中文 Writer' }))
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('reports clipboard rejection without announcing success or opening the card', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: mocks.writeText } })
    mocks.writeText.mockRejectedValue(new Error('permission denied'))
    const open = vi.fn()
    render(<SkillCard skill={skill} variant="market" onClick={open} />)
    fireEvent.click(screen.getByRole('button', { name: 'skillDetail.copyCoordinate: @semi/writer' }))
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('skillCard.copyFailed'))
    expect(screen.getByRole('status').textContent).toBe('')
    expect(open).not.toHaveBeenCalled()
  })
})
