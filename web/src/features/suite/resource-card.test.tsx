import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ResourceCard } from './resource-card'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('ResourceCard', () => {
  it('renders an explicit Suite type independently from a same-slug Skill', () => {
    const html = renderToStaticMarkup(
      <ResourceCard
        resource={{
          resourceType: 'SUITE',
          detailUrl: '/suite/team-ai/starter',
          id: 10,
          namespace: 'team-ai',
          namespaceDisplayName: 'AI Team',
          slug: 'starter',
          displayName: 'Starter Suite',
          version: '2.0.0',
          visibility: 'PUBLIC',
          installCount: 3,
          available: true,
          updatedAt: '2026-09-07T10:00:00Z',
          labels: [{ slug: 'healthcare', type: 'RECOMMENDED', displayName: '医疗健康' }],
        }}
        onClick={() => undefined}
      />,
    )

    expect(html).toContain('suite.resourceTypeSuite')
    expect(html).toContain('Starter Suite')
    expect(html).toContain('myNamespaces.typeGlobal / AI Team')
    expect(html).not.toContain('@team-ai')
    expect(html).toContain('v2.0.0')
    expect(html).toContain('医疗健康')
  })

  it.each([
    ['team-ai', undefined, 'myNamespaces.typeGlobal / team-ai'],
    ['team-ai', '  ', 'myNamespaces.typeGlobal / team-ai'],
    ['semi', 'semi', 'myNamespaces.typeGlobal'],
  ])('shows the unavailable state and formats namespace %s with display name %s', (namespace, namespaceDisplayName, expected) => {
    const html = renderToStaticMarkup(
      <ResourceCard
        resource={{
          resourceType: 'SUITE',
          detailUrl: `/suite/${namespace}/degraded`,
          id: 11,
          namespace,
          namespaceDisplayName,
          slug: 'degraded',
          displayName: 'Degraded Suite',
          version: '1.0.0',
          visibility: 'PUBLIC',
          installCount: 0,
          available: false,
          updatedAt: '2026-09-07T10:00:00Z',
        }}
        onClick={() => undefined}
      />,
    )

    expect(html).toContain('suite.unavailable')
    expect(html).toContain(`>${expected}</span>`)
  })
})
