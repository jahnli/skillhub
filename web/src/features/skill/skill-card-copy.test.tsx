import { expectTooltip } from '@/shared/ui/tooltip.test-utils'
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
  describe.each(['market', 'default'] as const)('%s namespace label', variant => {
    it.each(['EED', '企业工程研发部门', '  EED  '])('shows the configured name %s while copying the slug coordinate', async namespaceDisplayName => {
      vi.stubGlobal('navigator', { clipboard: { writeText: mocks.writeText } })
      mocks.writeText.mockResolvedValue(undefined)
      render(<SkillCard skill={{ ...skill, namespace: 'eed', namespaceDisplayName }} variant={variant} />)
      const label = `myNamespaces.typeGlobal / ${namespaceDisplayName.trim()}`
      await expectTooltip(screen.getByText(label), label)
      expect(screen.queryByText('@eed')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'skillDetail.copyCoordinate: @semi/eed/writer' }))
      await waitFor(() => expect(mocks.writeText).toHaveBeenCalledExactlyOnceWith('@semi/eed/writer'))
    })

    it.each([undefined, '', '   '])('falls back to the slug when the display name is %s', async namespaceDisplayName => {
      render(<SkillCard skill={{ ...skill, namespace: 'eed', namespaceDisplayName }} variant={variant} />)
      await expectTooltip(screen.getByText('myNamespaces.typeGlobal / eed'), 'myNamespaces.typeGlobal / eed')
    })

    it('preserves the localized public namespace label', () => {
      render(<SkillCard skill={{ ...skill, namespaceDisplayName: 'Global' }} variant={variant} />)
      expect(screen.getByText('myNamespaces.typeGlobal')).toBeTruthy()
    })
  })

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
