import { describe, expect, it } from 'vitest'
import { legacyGithubMarketSearch, validateMarketSearch } from './market-route-search'

describe('market repository URL state', () => {
  const repository = {
    q: 'agent', source: 'github', view: 'repositories', repositoryId: '9223372036854775807',
    repositoryPage: '2', page: '3', memberQuery: 'writer', snapshotId: '17', repositoryTab: 'history',
  }

  it('restores repository, list paging, member search and snapshot history from a URL', () => {
    const parsed = validateMarketSearch(repository)
    expect(parsed).toMatchObject({ ...repository, repositoryPage: 2, page: 3, starredOnly: false })
    expect(validateMarketSearch({ ...parsed })).toEqual(parsed)
  })

  it.each([{ source: 'platform' }, { source: 'all' }, { starredOnly: 'true' }])('drops repository state outside the GitHub view: %j', override => {
    const parsed = validateMarketSearch({ ...repository, ...override })
    expect(parsed).not.toHaveProperty('view')
    expect(parsed).not.toHaveProperty('repositoryId')
    expect(parsed).not.toHaveProperty('snapshotId')
  })

  it.each([-1, 1.5, 'not-a-number', 2147483648])('rejects invalid paging: %s', page => {
    const parsed = validateMarketSearch({ ...repository, page, repositoryPage: page })
    expect(parsed.page).toBe(0)
    expect(parsed.repositoryPage).toBeUndefined()
  })

  it.each(['0', '-1', '1e3', '12/34', '1'.repeat(20)])('rejects invalid resource IDs: %s', id => {
    const parsed = validateMarketSearch({ ...repository, repositoryId: id, snapshotId: id })
    expect(parsed.repositoryId).toBeUndefined()
    expect(parsed.snapshotId).toBeUndefined()
  })

  it('retains the original @github-only scope for legacy skill links', () => {
    expect(legacyGithubMarketSearch({ q: 'agent', namespace: 'other', sort: 'downloads', page: 4 })).toMatchObject({
      source: 'github', namespace: 'github', q: 'agent', sort: 'downloads', page: 4, starredOnly: false,
    })
  })

  it('keeps legacy repository deep links without applying a skill namespace restriction', () => {
    expect(legacyGithubMarketSearch(repository)).toMatchObject({
      source: 'github', view: 'repositories', repositoryId: repository.repositoryId, snapshotId: '17',
      repositoryTab: 'history', memberQuery: 'writer', repositoryPage: 2, page: 3, namespace: undefined,
    })
  })
})
