import { afterEach, describe, expect, test } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { createTempHome } from '../helpers/temp-env'
import { startFakeRegistry } from '../helpers/fake-registry'
import { runCli } from '../helpers/run-cli'

let registry: Awaited<ReturnType<typeof startFakeRegistry>> | undefined
afterEach(() => { registry?.stop(); registry = undefined })

describe('group-qualified command inputs', () => {
  test.each(['semi', 'eed', 'hr'])('installs and removes the same slug in %s', async namespace => {
    const env = await createTempHome()
    const cliEnv = { HOME: env.home, USERPROFILE: env.home }
    const slug = 'git-commit-push'
    const coordinate = namespace === 'semi' ? '@semi/git-commit-push' : `@semi/${namespace}/git-commit-push`
    registry = await startFakeRegistry({ skills: ['semi', 'eed', 'hr'].map(space => ({
      namespace: space, slug, version: '1.0.0', zipBytes: zipSync({ 'SKILL.md': strToU8(`# ${space}`) }),
    })) })
    const directory = join(env.cwd, 'skills')
    const installed = await runCli(['install', coordinate, '--registry', registry.url, '--dir', directory], cliEnv)
    expect(installed.exitCode).toBe(0)
    expect(installed.stdout).toContain(coordinate)
    expect(registry.received.resolve).toMatchObject({ namespace, slug })
    expect(await readFile(join(directory, slug, 'SKILL.md'), 'utf8')).toBe(`# ${namespace}`)
    const metadata = JSON.parse(await readFile(join(directory, slug, '.ai-asset', 'metadata.json'), 'utf8'))
    expect(metadata).toMatchObject({ namespace, slug })
    const upgraded = await runCli(['upgrade', coordinate, '--registry', registry.url, '--check', '--json'], cliEnv)
    expect(upgraded.exitCode).toBe(0)
    expect(JSON.parse(upgraded.stdout).items[0].coordinate).toBe(coordinate)
    const removed = await runCli(['remove', coordinate, '--registry', registry.url], cliEnv)
    expect(removed.exitCode).toBe(0)
    expect(removed.stdout).toContain(coordinate)
  })

  test.each([
    ['install', '@eed/git-commit-push'],
    ['upgrade', '@eed/git-commit-push', '--check'],
    ['remove', '@eed/git-commit-push', '--remote', '--hard'],
    ['suite', 'install', '@eed/git-commit-push'],
  ].map(args => ({ args })))('rejects old coordinates in %j before registry access', async ({ args }) => {
    const env = await createTempHome()
    registry = await startFakeRegistry({ skills: [] })
    const result = await runCli([...args, '--registry', registry.url, '--json'], { HOME: env.home, USERPROFILE: env.home })
    expect(result.exitCode).toBe(5)
    expect(JSON.parse(result.stderr).message).toContain('use @semi/<skill> or @semi/<namespace>/<skill>')
    expect(registry.received.resolve).toBeNull()
  })
})
