import { afterEach, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { createTempHome } from '../helpers/temp-env'
import { startFakeRegistry } from '../helpers/fake-registry'
import { runCli } from '../helpers/run-cli'

const directories: string[] = []
const registries: Array<Awaited<ReturnType<typeof startFakeRegistry>>> = []
afterEach(async () => {
  for (const registry of registries.splice(0)) registry.stop()
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true, force: true })
})
async function fixture() {
  const env = await createTempHome()
  directories.push(env.home, env.cwd)
  return { ...env, processEnv: { HOME: env.home, USERPROFILE: env.home } }
}

test('CLI ignores old credentials and login/logout write only .asset', async () => {
  const env = await fixture()
  const registry = await startFakeRegistry({ token: 'sk_current' }); registries.push(registry)
  await mkdir(join(env.home, '.skillhub'))
  await writeFile(join(env.home, '.skillhub/config.json'), JSON.stringify({ registry: registry.url }))
  const old = JSON.stringify({ tokens: { [registry.url]: 'sk_current', 'https://other.test': 'other' } })
  await writeFile(join(env.home, '.skillhub/credentials.json'), old)
  expect((await runCli(['whoami', '--registry', registry.url, '--json'], env.processEnv)).exitCode).toBe(2)
  expect(await readdir(env.home)).not.toContain('.asset')
  expect((await runCli(['login', '--token', 'sk_current', '--registry', registry.url, '--json'], env.processEnv)).exitCode).toBe(0)
  expect((await runCli(['whoami', '--json'], env.processEnv)).exitCode).toBe(0)
  expect((await runCli(['logout', '--json'], env.processEnv)).exitCode).toBe(0)
  expect(JSON.parse(await readFile(join(env.home, '.asset/credentials.json'), 'utf8'))).toEqual({ tokens: {} })
  expect(await readFile(join(env.home, '.skillhub/credentials.json'), 'utf8')).toBe(old)
  expect((await runCli(['whoami', '--json'], env.processEnv)).exitCode).toBe(2)
}, 30000)

function release(content: string) {
  const bytes = strToU8(content)
  const fileHash = createHash('sha256').update(bytes).digest('hex')
  return { fingerprint: `sha256:${createHash('sha256').update(`SKILL.md:${fileHash}\n`).digest('hex')}`, zipBytes: zipSync({ 'SKILL.md': bytes }) }
}

test('CLI ignores old inventory and cannot adopt .ai-asset records even with force', async () => {
  const env = await fixture()
  const skill = { namespace: 'team', slug: 'current', version: '1.0.0', versionId: 1, ...release('# v1') }
  const registry = await startFakeRegistry({ skills: [skill] }); registries.push(registry)
  const root = join(env.cwd, 'skills'), target = join(root, 'current')
  await mkdir(root)
  const args = ['@semi/team/current', '--registry', registry.url]
  expect((await runCli(['install', ...args, '--dir', root, '--json'], env.processEnv)).exitCode).toBe(0)
  await rename(join(env.home, '.asset'), join(env.home, '.skillhub'))
  await rename(join(target, '.asset'), join(target, '.ai-asset'))
  const oldInventory = await readFile(join(env.home, '.skillhub/inventory.json'))
  const oldMetadata = await readFile(join(target, '.ai-asset/metadata.json'))
  skill.version = '2.0.0'; skill.versionId = 2; Object.assign(skill, release('# v2'))
  const checked = await runCli(['upgrade', ...args, '--check', '--json'], env.processEnv)
  expect(checked.exitCode).toBe(5)
  expect(checked.stderr).toContain('not installed')
  expect(await readdir(env.home)).not.toContain('.asset')
  expect(await readFile(join(env.home, '.skillhub/inventory.json'))).toEqual(oldInventory)
  // A current inventory cannot establish ownership without a current installation record.
  await rename(join(env.home, '.skillhub'), join(env.home, '.asset'))
  const forced = await runCli(['upgrade', ...args, '--force', '--json'], env.processEnv)
  expect(forced.exitCode).not.toBe(0)
  expect(await readFile(join(target, 'SKILL.md'), 'utf8')).toBe('# v1')
  expect(await readFile(join(target, '.ai-asset/metadata.json'))).toEqual(oldMetadata)
  expect(await readdir(target)).not.toContain('.asset')
  expect(await readFile(join(env.home, '.asset/inventory.json'))).toEqual(oldInventory)
}, 30000)
