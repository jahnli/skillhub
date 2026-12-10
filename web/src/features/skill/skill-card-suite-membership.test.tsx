import { expectTooltip } from '@/shared/ui/tooltip.test-utils'
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SkillCard } from './skill-card'

vi.mock('@/api/client', () => ({ buildApiUrl: (url: string) => url }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/features/social/use-star', () => ({ useStarredIdSet: () => ({ starredIds: new Set<number>() }) }))
vi.mock('react-i18next', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))

const baseSkill = {
  id: 1,
  slug: 'workflow-helper',
  displayName: 'Workflow Helper',
  summary: 'A skill that can also be used independently.',
  namespace: 'team-a',
  downloadCount: 0,
  starCount: 0,
  ratingCount: 0,
  updatedAt: '2026-10-26T00:00:00Z',
  canSubmitPromotion: false,
}

afterEach(cleanup)

describe('SkillCard Suite membership hint', () => {
  it('shows one passive hint when a visible Suite references the skill', async () => {
    const skill = { ...baseSkill, hasVisibleSuites: true }
    render(<SkillCard skill={skill} />)

    const badge = screen.getByText('skillCard.relatedSuites')
    await expectTooltip(badge, 'skillCard.relatedSuitesHint')
    expect(badge.closest('a, button')).toBeNull()
    expect(badge.tabIndex).toBe(0)
    expect(screen.getAllByText('skillCard.relatedSuites')).toHaveLength(1)
  })

  it.each([false, undefined])('does not infer membership when the response flag is %s', (hasVisibleSuites) => {
    const skill = { ...baseSkill, hasVisibleSuites }
    render(<SkillCard skill={skill} />)

    expect(screen.queryByText('skillCard.relatedSuites')).toBeNull()
  })

  it('keeps the existing card navigation for clicking the hint, Enter and Space', () => {
    const onClick = vi.fn()
    const skill = { ...baseSkill, hasVisibleSuites: true }
    render(<SkillCard skill={skill} onClick={onClick} />)

    fireEvent.click(screen.getByText('skillCard.relatedSuites'))
    const card = screen.getByRole('link')
    fireEvent.keyDown(card, { key: 'Enter' })
    fireEvent.keyDown(card, { key: ' ' })
    expect(onClick).toHaveBeenCalledTimes(3)
    fireEvent.keyDown(card, { key: 'ArrowDown' })
    expect(onClick).toHaveBeenCalledTimes(3)
    expect(card.querySelectorAll('a')).toHaveLength(0)
    expect(card.querySelectorAll('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'skillDetail.copyCoordinate: @semi/team-a/workflow-helper' })).toBeDefined()
  })

  it('retains long names and namespaces with a secondary wrapping hint', async () => {
    const skill = {
      ...baseSkill,
      displayName: 'A'.repeat(180),
      namespace: 'team-'.repeat(25),
      namespaceDisplayName: '企业工程研发部门'.repeat(20),
      hasVisibleSuites: true,
    }
    render(<SkillCard skill={skill} />)

    await expectTooltip(screen.getByRole('heading', { name: skill.displayName }), skill.displayName)
    const namespaceLabel = `myNamespaces.typeGlobal / ${skill.namespaceDisplayName}`
    await expectTooltip(screen.getByText(namespaceLabel), namespaceLabel)
    expect(screen.getByText('skillCard.relatedSuites').className).toContain('shrink-0')
  })
})


describe('market skill cards', () => {
  it.each([
    ['PUBLIC', 'publish.visibilityOptions.public'],
    ['NAMESPACE_ONLY', 'skillCard.namespaceMembersOnly'],
    ['PRIVATE', 'publish.visibilityOptions.private'],
  ])('shows the actual %s visibility as a passive badge', (visibility, label) => {
    const onClick = vi.fn()
    render(<SkillCard variant="market" skill={{ ...baseSkill, visibility }} onClick={onClick} />)

    const badge = screen.getByLabelText(`publish.visibility: ${label}`)
    expect(badge.textContent).toBe(label)
    expect(badge.classList.contains('badge-soft')).toBe(true)
    expect(badge.closest('button, a')).toBeNull()
    expect(badge.tabIndex).toBe(-1)
    expect(screen.getByText('myNamespaces.typeGlobal / team-a')).toBeDefined()
    fireEvent.click(badge)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it.each([undefined, 'UNKNOWN'])('does not infer visibility from the namespace when it is %s', visibility => {
    render(<SkillCard variant="market" skill={{ ...baseSkill, visibility }} />)
    expect(screen.getByText('myNamespaces.typeGlobal / team-a')).toBeDefined()
    expect(screen.queryByLabelText(/^publish.visibility:/)).toBeNull()
  })

  it('keeps the restored card metadata and existing keyboard navigation', async () => {
    const onClick = vi.fn()
    const skill = {
      ...baseSkill,
      displayName: '技能'.repeat(80),
      namespace: 'team-'.repeat(25),
      namespaceDisplayName: 'Enterprise Engineering Department '.repeat(10),
      source: 'platform',
      ownerDisplayName: '张三 / Skill Publisher',
      labels: [{ slug: 'writing', displayName: 'Writing' }],
      hasVisibleSuites: true,
    }
    render(<SkillCard variant="market" skill={skill} labels={skill.labels} onClick={onClick} />)

    await expectTooltip(screen.getByRole('heading', { name: skill.displayName }), skill.displayName)
    const namespaceLabel = `myNamespaces.typeGlobal / ${skill.namespaceDisplayName.trim()}`
    await expectTooltip(screen.getByText(namespaceLabel), namespaceLabel)
    expect(screen.getByRole('list').textContent).toBe('Writing')
    expect(screen.getByText('skillCard.source.platform')).toBeDefined()
    expect(screen.getByText('skillCard.relatedSuites')).toBeDefined()
    expect(screen.getByLabelText(skill.ownerDisplayName, { selector: '.si-identity-avatar' }).tabIndex).toBe(0)
    const updateMetadata = document.querySelector('svg.lucide-clock')!.parentElement!
    expect(updateMetadata.querySelector('time')?.getAttribute('dateTime')).toBe(skill.updatedAt)
    expect(updateMetadata.tabIndex).toBe(-1)
    expect(updateMetadata.hasAttribute('title')).toBe(false)
    fireEvent.focus(updateMetadata)
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.click(screen.getByText('Writing'))
    fireEvent.keyDown(screen.getByRole('link'), { key: 'Enter' })
    fireEvent.keyDown(screen.getByRole('link'), { key: ' ' })
    expect(onClick).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('link').querySelectorAll('a')).toHaveLength(0)
    expect(screen.getByRole('link').querySelectorAll('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: `skillDetail.copyCoordinate: @semi/${skill.namespace}/${skill.slug}` })).toBeDefined()
  })

  it.each(['platform', 'github'])('shows the %s source alongside the update metadata', async (source) => {
    render(<SkillCard variant="market" skill={{ ...baseSkill, source }} />)
    const sourceLabel = screen.getByText(`skillCard.source.${source}`)
    await expectTooltip(sourceLabel, `search.source.${source}Hint`)
    expect(sourceLabel.parentElement?.textContent).not.toContain('@team-a')
    expect(sourceLabel.parentElement?.querySelector('svg.lucide-clock')).not.toBeNull()
  })

  it('does not invent labels or provenance when optional fields are absent', () => {
    render(<SkillCard variant="market" skill={baseSkill} />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.queryByText('skillCard.source.platform')).toBeNull()
    expect(screen.queryByText('skillCard.source.github')).toBeNull()
  })

  it('respects an explicit empty label override', () => {
    const skill = { ...baseSkill, labels: [{ slug: 'writing', displayName: 'Writing' }] }
    render(<SkillCard variant="market" skill={skill} labels={[]} />)
    expect(screen.queryByText('Writing')).toBeNull()
  })
})
