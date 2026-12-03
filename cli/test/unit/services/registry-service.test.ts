import { describe, expect, test } from 'bun:test'
import { resolveRegistry, resolveToken, resolveTokenWithSource } from '../../../src/services/registry-service'

describe('registry-service', () => {
  test('prefers AI_ASSET variables while preserving arguments and legacy fallback', () => {
    const env = { AI_ASSET_REGISTRY: 'https://new.example/', SKILLHUB_REGISTRY: 'https://old.example', AI_ASSET_TOKEN: 'new-token', SKILLHUB_TOKEN: 'old-token' }
    expect(resolveRegistry({}, env, {})).toBe('https://new.example')
    expect(resolveRegistry({ registry: 'https://argument.example' }, env, {})).toBe('https://argument.example')
    expect(resolveToken({}, env, 'saved')).toBe('new-token')
    expect(resolveToken({ token: 'argument' }, env, 'saved')).toBe('argument')
    expect(resolveRegistry({}, { AI_ASSET_REGISTRY: '', SKILLHUB_REGISTRY: 'https://old.example' }, {})).toBe('https://old.example')
    expect(resolveToken({}, { AI_ASSET_TOKEN: '', SKILLHUB_TOKEN: 'old-token' })).toBe('old-token')
  })
  test('resolves registry by cli arg, env, config, default order', () => {
    expect(resolveRegistry({ registry: 'https://arg.example.com' }, {}, { registry: 'https://config.example.com' }))
      .toBe('https://arg.example.com')
    expect(resolveRegistry({}, { SKILLHUB_REGISTRY: 'https://env.example.com' }, { registry: 'https://config.example.com' }))
      .toBe('https://env.example.com')
    expect(resolveRegistry({}, {}, { registry: 'https://config.example.com' })).toBe('https://config.example.com')
    expect(resolveRegistry({}, {}, {})).toBe('https://skill.xfyun.cn')
  })

  test('resolves token by cli arg, env, credentials order', () => {
    expect(resolveToken({ token: 'arg' }, {}, 'stored')).toBe('arg')
    expect(resolveToken({}, { SKILLHUB_TOKEN: 'env' }, 'stored')).toBe('env')
    expect(resolveToken({}, {}, 'stored')).toBe('stored')
  })

  test('resolves the token source by cli arg, env, credentials order', () => {
    expect(resolveTokenWithSource({ token: 'arg' }, { SKILLHUB_TOKEN: 'env' }, 'stored'))
      .toEqual({ token: 'arg', source: 'argument' })
    expect(resolveTokenWithSource({}, { SKILLHUB_TOKEN: 'env' }, 'stored'))
      .toEqual({ token: 'env', source: 'environment' })
    expect(resolveTokenWithSource({}, {}, 'stored')).toEqual({ token: 'stored', source: 'stored' })
    expect(resolveTokenWithSource({}, {}, undefined)).toBeUndefined()
  })

  test('treats an empty token argument as absent, as resolveToken does', () => {
    expect(resolveTokenWithSource({ token: '' }, { SKILLHUB_TOKEN: 'env' }, 'stored'))
      .toEqual({ token: 'env', source: 'environment' })
    expect(resolveToken({ token: '' }, { SKILLHUB_TOKEN: 'env' }, 'stored')).toBe('env')
  })

  test('keeps resolveToken equivalent to the source-aware resolver', () => {
    const cases: Array<[{ token?: string }, NodeJS.ProcessEnv, string | undefined]> = [
      [{ token: 'arg' }, { SKILLHUB_TOKEN: 'env' }, 'stored'],
      [{}, { SKILLHUB_TOKEN: 'env' }, 'stored'],
      [{}, {}, 'stored'],
      [{}, {}, undefined]
    ]

    for (const [args, env, stored] of cases) {
      expect(resolveToken(args, env, stored)).toBe(resolveTokenWithSource(args, env, stored)?.token)
    }
  })
})
