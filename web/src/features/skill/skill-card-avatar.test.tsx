// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  downloadCount: 0, starCount: 0,
  updatedAt: '2026-11-11T00:00:00Z', canSubmitPromotion: false,
}
afterEach(() => {
  cleanup()
  document.getElementById('skillhub-portals')?.remove()
})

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

describe.each(['market', 'default'] as const)('%s publisher preview', variant => {
  it('opens from the avatar, uses the shared portal and does not navigate when reading the card', async () => {
    const portal = document.createElement('div')
    portal.id = 'skillhub-portals'
    document.body.append(portal)
    const onClick = vi.fn()
    const view = render(<SkillCard variant={variant} onClick={onClick} skill={{
      ...skill, ownerId: 'opaque-internal-id', ownerDisplayName: 'Alice', ownerAvatarUrl: '/people/alice.png',
    }} />)
    const name = screen.getByText('Alice')
    const identity = screen.getByLabelText('Alice', { selector: '.si-identity-avatar' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(name.closest('.si-identity')?.querySelector('[data-comp$="/UserAvatarLink"]')?.contains(identity)).toBe(true)
    fireEvent.mouseOver(identity)
    fireEvent.mouseEnter(identity)
    const card = await screen.findByRole('dialog', { name: 'skillCard.publisherProfile' })
    expect(portal.contains(card)).toBe(true)
    expect(view.container.contains(card)).toBe(false)
    expect(within(card).getByText('Alice')).toBeDefined()
    expect(within(card).getByRole('img').getAttribute('src')).toBe('/registry/people/alice.png')
    expect(card.textContent).not.toContain('opaque-internal-id')
    expect(card.querySelector('.si-profile-account, .si-profile-fields')).toBeNull()
    fireEvent.click(within(card).getByText('Alice'))
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.keyDown(identity, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('heading', { name: 'Weather' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('opens on keyboard focus and closes with Escape without opening the skill', async () => {
    const onClick = vi.fn()
    render(<SkillCard variant={variant} onClick={onClick} skill={{ ...skill, ownerDisplayName: 'Alice' }} />)
    const identity = screen.getByLabelText('Alice', { selector: '.si-identity-avatar' })
    expect(identity.tabIndex).toBe(0)
    act(() => identity.focus())
    const card = await screen.findByRole('dialog', { name: 'skillCard.publisherProfile' })
    expect(within(card).getByText('Alice')).toBeDefined()
    fireEvent.keyDown(identity, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(identity)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('uses the localized built-in publisher name and omits absent identities', () => {
    const view = render(<SkillCard variant={variant} skill={{ ...skill, ownerId: 'builtin-skill-publisher', ownerDisplayName: 'Unlocalized system name' }} />)
    expect(screen.getByText('skillCard.builtinPublisher')).toBeDefined()
    expect(screen.queryByText('Unlocalized system name')).toBeNull()
    view.rerender(<SkillCard variant={variant} skill={{ ...skill, ownerDisplayName: '  ' }} />)
    expect(view.container.querySelector('[data-comp$="/UserAvatarLink"]')).toBeNull()
  })
})
