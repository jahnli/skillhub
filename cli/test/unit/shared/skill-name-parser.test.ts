import { describe, expect, test } from 'bun:test'
import { formatSkillCoordinate, hasExplicitNamespace, parseSkillName, resolveSkillName } from '../../../src/shared/skill-name-parser'
import { EXIT } from '../../../src/shared/constants'
import { CliError } from '../../../src/shared/errors'

function expectUsageError(callback: () => unknown): void {
  let error: unknown
  try { callback() } catch (caught) { error = caught }
  expect(error).toBeInstanceOf(CliError)
  expect((error as CliError).exitCode).toBe(EXIT.usage)
}

describe('group-qualified coordinates', () => {
  test.each([
    ['@semi/git-commit-push', 'semi', 'git-commit-push'],
    ['@semi/eed/git-commit-push', 'eed', 'git-commit-push'],
    ['@semi/hr/git-commit-push', 'hr', 'git-commit-push'],
    ['@semi/研发/代码审查', '研发', '代码审查'],
  ])('resolves and formats %s', (coordinate, namespace, slug) => {
    expect(parseSkillName(coordinate)).toEqual({ namespace, slug })
    expect(formatSkillCoordinate(namespace, slug)).toBe(coordinate)
    expect(hasExplicitNamespace(coordinate)).toBe(true)
    expect(resolveSkillName(coordinate, namespace)).toEqual({ namespace, slug })
  })

  test.each([
    '', '@eed/git-commit-push', 'eed/git-commit-push', 'eed--git-commit-push',
    '@team/my-skill', '@global/my-skill', '@semi', '@semi/', '@semi//skill',
    '@semi/eed/', '@semi/eed/skill/extra', '@semi/semi/skill', '@semi/../skill',
    '@semi/eed/skill@1.0.0', '@semi/eed/skill name', '@semi/EED/skill',
  ])('rejects legacy or malformed input %p', coordinate => {
    expectUsageError(() => parseSkillName(coordinate))
  })

  test('retains bare-name selection and explicit namespace options', () => {
    expect(parseSkillName('my-skill')).toEqual({ namespace: 'semi', slug: 'my-skill' })
    expect(parseSkillName('my-skill', 'eed')).toEqual({ namespace: 'eed', slug: 'my-skill' })
    expect(resolveSkillName('my-skill', 'hr')).toEqual({ namespace: 'hr', slug: 'my-skill' })
    expect(hasExplicitNamespace('my-skill')).toBe(false)
  })

  test('does not allow --namespace to redirect a full coordinate', () => {
    expectUsageError(() => resolveSkillName('@semi/eed/my-skill', 'hr'))
    expectUsageError(() => resolveSkillName('@semi/my-skill', 'eed'))
  })
})
