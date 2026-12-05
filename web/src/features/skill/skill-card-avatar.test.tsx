// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SkillSummary } from '@/api/types'
import { SkillCard } from './skill-card'

vi.mock('@/api/client', () => ({ buildApiUrl: (url: string) => `/registry${url}` }))
vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/features/social/use-star', () => ({ useStarredIdSet: () => ({ starredIds: new Set<number>() }) }))
vi.mock('react-i18next', async original => ({
  ...await original<typeof import('react-i18next')>(),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))

const skill: SkillSummary = {
  id: 1, namespace: 'team', slug: 'weather', displayName: 'Weather',
  downloadCount: 0, starCount: 0, ratingCount: 0,
  updatedAt: '2026-11-11T00:00:00Z', canSubmitPromotion: false,
}
afterEach(cleanup)

describe('SkillCard identity across discovery pages', () => {
  it.each(['market', 'default'] as const)('shows the owner photo independently of the skill image in %s cards', variant => {
    const onClick = vi.fn()
    const view = render(<SkillCard variant={variant} onClick={onClick} skill={{ ...skill,
      ownerDisplayName: 'Alice', ownerAvatarUrl: '/people/alice.png', avatarUrl: '/skills/weather.png',
    }} />)
    const photo = view.container.querySelector('img[src="/registry/people/alice.png"]')!
    expect(photo).not.toBeNull()
    expect(screen.getByText('Alice')).toBeDefined()
    fireEvent.click(photo)
    expect(onClick).toHaveBeenCalledOnce()
    fireEvent.error(photo)
    expect(view.container.querySelector('img[src="/registry/people/alice.png"]')).toBeNull()
    expect(screen.getByText('A')).toBeDefined()

    view.rerender(<SkillCard variant={variant} skill={{ ...skill, ownerDisplayName: '李佳衡', ownerAvatarUrl: '/people/li.png' }} />)
    expect(view.container.querySelector('img[src="/registry/people/li.png"]')).not.toBeNull()
    expect(screen.queryByText('A')).toBeNull()
  })

  it('falls back to the owner initial when no photo is available', () => {
    render(<SkillCard variant="market" skill={{ ...skill, ownerDisplayName: '李佳衡', ownerAvatarUrl: null }} />)
    expect(screen.getByText('李')).toBeDefined()
    expect(screen.getByText('李佳衡')).toBeDefined()
  })

  it('preserves external avatar URLs when the API has a path prefix', () => {
    const view = render(<SkillCard variant="market" skill={{ ...skill, ownerDisplayName: 'Alice', ownerAvatarUrl: 'https://example.com/alice.png' }} />)
    expect(view.container.querySelector('img')?.getAttribute('src')).toBe('https://example.com/alice.png')
  })

  it('defaults to the skill initial and keeps its coordinate color when renamed', () => {
    const view = render(<SkillCard skill={skill} />)
    const palette = screen.getByText('W').className
    view.rerender(<SkillCard skill={{ ...skill, displayName: 'Forecast' }} />)
    expect(screen.getByText('F').className).toBe(palette)
    expect(screen.getByText('F').className).not.toContain('bg-primary/10')
  })

  it('assigns varied colors without page-specific avatar props', () => {
    const skills = Array.from({ length: 16 }, (_, index) => ({ ...skill, id: index, slug: `weather-${index}`, displayName: String.fromCharCode(65 + index) }))
    render(<>{skills.map(item => <SkillCard key={item.id} skill={item} />)}</>)
    const colors = skills.map(item => screen.getAllByText(item.displayName).find(node => node.getAttribute('aria-hidden') === 'true')!.className)
    expect(new Set(colors).size).toBeGreaterThanOrEqual(6)
  })
})
