import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { clearDeletedSkillQueries, isDeleteSlugConfirmationValid, resolveDeletedSkillReturnTo } from './skill-delete-flow'

describe('isDeleteSlugConfirmationValid', () => {
  it('requires an exact slug match', () => {
    expect(isDeleteSlugConfirmationValid('demo-skill', 'demo-skill')).toBe(true)
    expect(isDeleteSlugConfirmationValid('demo-skill', 'Demo-Skill')).toBe(false)
    expect(isDeleteSlugConfirmationValid('demo-skill', 'demo')).toBe(false)
  })
})

describe('resolveDeletedSkillReturnTo', () => {
  it('prefers a safe in-app return path', () => {
    expect(resolveDeletedSkillReturnTo('/dashboard/skills')).toBe('/dashboard/skills')
  })

  it('falls back to search when return path is unsafe or missing', () => {
    expect(resolveDeletedSkillReturnTo('https://example.com')).toBe('/search')
    expect(resolveDeletedSkillReturnTo(undefined)).toBe('/search')
  })
})

describe('clearDeletedSkillQueries', () => {
  it('removes deleted skill detail caches while keeping list caches refreshable', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['skills', 'semi', 'demo-skill'], { id: 1 })
    queryClient.setQueryData(['skills', 'semi', 'demo-skill', 'versions'], [{ version: '1.0.0' }])
    queryClient.setQueryData(['skills', 'semi', 'demo-skill', 'versions', '1.0.0', 'files'], [{ id: 1 }])
    queryClient.setQueryData(['skills', 1, 'star'], { starred: true })
    queryClient.setQueryData(['skill-likes', 1, 'user-a', 'summary'], { liked: true })
    queryClient.setQueryData(['skills', 'my'], { items: [{ slug: 'demo-skill' }], total: 1, page: 0, size: 12 })

    clearDeletedSkillQueries(queryClient, 'semi', 'demo-skill', 1)

    expect(queryClient.getQueryData(['skills', 'semi', 'demo-skill'])).toBeUndefined()
    expect(queryClient.getQueryData(['skills', 'semi', 'demo-skill', 'versions'])).toBeUndefined()
    expect(queryClient.getQueryData(['skills', 'semi', 'demo-skill', 'versions', '1.0.0', 'files'])).toBeUndefined()
    expect(queryClient.getQueryData(['skills', 1, 'star'])).toBeUndefined()
    expect(queryClient.getQueryData(['skill-likes', 1, 'user-a', 'summary'])).toBeUndefined()
    expect(queryClient.getQueryData(['skills', 'my'])).toEqual({
      items: [{ slug: 'demo-skill' }],
      total: 1,
      page: 0,
      size: 12,
    })
  })
})
