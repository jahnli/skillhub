// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, expect, it, vi } from 'vitest'
import type { SkillSummary } from '@/api/types'
import { expectTooltip } from '@/shared/ui/tooltip.test-utils'
import { SkillCard } from './skill-card'

vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/features/social/use-star', () => ({ useStarredIdSet: () => ({ starredIds: new Set() }) }))

const skill = {
  id: 1, namespace: 'github', slug: 'writing-skills', displayName: 'writing-skills', source: 'github',
  summary: 'Use when creating new skills, editing existing skills, or verifying skills work before deployment',
  downloadCount: 0, starCount: 0, updatedAt: '2026-12-12T06:52:08Z', canSubmitPromotion: false,
} satisfies SkillSummary

afterEach(cleanup)

it('localizes the GitHub market summary and tooltip while preserving other sources and updated text', async () => {
  const i18n = createInstance()
  await i18n.init({ lng: 'zh-CN', resources: {} })
  const card = (item: SkillSummary) => (
    <I18nextProvider i18n={i18n}><SkillCard variant="market" skill={item} /></I18nextProvider>
  )
  const view = render(card(skill))
  const translation = '创建或编辑技能，并在部署前验证技能能否正常运行。'
  await expectTooltip(screen.getByText(translation), translation)
  expect(screen.getByText(skill.displayName)).toBeTruthy()

  view.rerender(card({ ...skill, source: 'platform' }))
  expect(screen.getByText(skill.summary)).toBeTruthy()
  view.rerender(card({ ...skill, summary: 'Updated upstream description' }))
  expect(screen.getByText('Updated upstream description')).toBeTruthy()

  view.rerender(card(skill))
  await act(async () => { await i18n.changeLanguage('en') })
  await expectTooltip(screen.getByText(skill.summary), skill.summary)
})
