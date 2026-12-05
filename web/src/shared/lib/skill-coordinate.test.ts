import { describe, expect, it } from 'vitest'
import { formatSkillCoordinate, parseSkillCoordinate } from './skill-coordinate'

describe('public group coordinates', () => {
  it.each([
    ['semi', 'git-commit-push', '@semi/git-commit-push'],
    ['eed', 'git-commit-push', '@semi/eed/git-commit-push'],
    ['hr', 'git-commit-push', '@semi/hr/git-commit-push'],
    ['研发', '代码审查', '@semi/研发/代码审查'],
  ])('preserves the actual namespace %s for navigation', (namespace, slug, coordinate) => {
    expect(formatSkillCoordinate(namespace, slug)).toBe(coordinate)
    expect(parseSkillCoordinate(coordinate)).toEqual({ namespace, slug })
  })

  it.each([undefined, '@eed/skill', '@semi/', '@semi//skill', '@semi/eed/skill/extra', '@semi/semi/skill', '@semi/../skill'])('rejects %s', value => {
    expect(parseSkillCoordinate(value)).toBeNull()
  })
})
