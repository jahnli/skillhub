import { afterEach, describe, expect, test } from 'bun:test'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join, normalize } from 'node:path'
import { createTempHome } from '../../helpers/temp-env'
import { ConfigStore } from '../../../src/stores/config-store'
import { CredentialsStore } from '../../../src/stores/credentials-store'
import { InventoryStore } from '../../../src/stores/inventory-store'
import { SyncWorkspaceStore } from '../../../src/stores/sync-workspace-store'
import { runHealth } from '../../../src/services/health-service'

const directories: string[] = []
afterEach(async () => { for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true }) })
async function fixture() {
  const env = await createTempHome()
  directories.push(env.home, env.cwd)
  await mkdir(join(env.home, '.skillhub'))
  for (const [name, value] of Object.entries({
    config: { registry: 'https://old.test', thirdParty: true },
    credentials: { tokens: { 'https://old.test': 'old-token' } },
    inventory: { schemaVersion: 2, records: [] },
    'namespace-sync': { registry: 'https://old.test', namespace: 'old', lastSyncAt: 'old', skills: {} }
  })) await writeFile(join(env.home, '.skillhub', `${name}.json`), JSON.stringify(value))
  return env
}

describe('.asset is the only state directory', () => {
  test('reads and health ignore old state without creating any new files', async () => {
    const { home } = await fixture()
    expect(await new ConfigStore(home).read()).toEqual({})
    expect(await new CredentialsStore(home).getToken('https://old.test')).toBeUndefined()
    expect(await new InventoryStore(home).read()).toEqual({ items: [] })
    expect(await new SyncWorkspaceStore(home).read()).toBeNull()
    const report = await runHealth({ offline: true, registry: 'https://current.test' }, { home, env: {} })
    expect(report.credentialSource).toBe('none')
    for (const path of Object.values(report.paths)) expect(normalize(path!)).toContain(join(home, '.asset'))
    expect(await readdir(home)).toEqual(['.skillhub'])
  })

  test('writes never import legacy fields or credentials and preserve current unknown fields', async () => {
    const { home } = await fixture()
    const config = new ConfigStore(home), credentials = new CredentialsStore(home)
    await config.setRegistry('https://new.test')
    expect(await config.read()).toEqual({ registry: 'https://new.test' })
    await config.write({ ...(await config.read()), thirdParty: { enabled: true } })
    await config.setRegistry('https://current.test')
    expect((await config.read()).thirdParty).toEqual({ enabled: true })
    await credentials.setToken('https://current.test', 'new-token')
    await credentials.deleteToken('https://old.test')
    expect(await credentials.read()).toEqual({ tokens: { 'https://current.test': 'new-token' } })
    expect(JSON.parse(await readFile(join(home, '.skillhub/config.json'), 'utf8')).registry).toBe('https://old.test')
  })

  test('invalid current state reports failure without consulting valid old files', async () => {
    const { home } = await fixture()
    await mkdir(join(home, '.asset'))
    for (const name of ['config', 'credentials', 'inventory', 'namespace-sync']) await writeFile(join(home, '.asset', `${name}.json`), '{invalid')
    await expect(new ConfigStore(home).read()).rejects.toThrow()
    await expect(new CredentialsStore(home).read()).rejects.toThrow()
    await expect(new InventoryStore(home).read()).rejects.toThrow()
    await expect(new SyncWorkspaceStore(home).read()).rejects.toThrow()
  })

  test('concurrent inventory writes and workspace state use only .asset', async () => {
    const { home, cwd } = await fixture()
    // Corrupt legacy state must not block a fresh current inventory.
    await writeFile(join(home, '.skillhub/inventory.json'), '{invalid')
    const rootDir = join(cwd, 'skills')
    await mkdir(rootDir)
    await Promise.all(['first', 'second'].map(slug => new InventoryStore(home).upsertTarget('https://current.test', 'team', slug, '1.0.0', {
      agent: 'codex', rootDir, installDir: join(rootDir, slug), installedAt: '2026-12-07'
    })))
    expect((await new InventoryStore(home).read()).items.map(x => x.slug).sort()).toEqual(['first', 'second'])
    const sync = new SyncWorkspaceStore(home)
    await sync.write({ registry: 'https://current.test', namespace: 'team', lastSyncAt: 'new', skills: {} })
    expect(sync.path).toBe(join(home, '.asset/namespace-sync.json'))
    expect((await sync.read())?.namespace).toBe('team')
    expect(await readFile(join(home, '.skillhub/inventory.json'), 'utf8')).toBe('{invalid')
  })
})
