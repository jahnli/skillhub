import { describe, expect, test } from 'bun:test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createTempHome } from '../../helpers/temp-env'
import { readInstalledSkillMetadata } from '../../../src/services/installed-skill-metadata'

describe('installation record location', () => {
  test.each([
    { source: 'ai-asset', registry: 'https://registry.test', namespace: 'eed', version: '1.0.0', status: 'valid' },
    { source: 'skillhub', registry: 'https://registry.test', namespace: 'eed', version: '1.0.0', status: 'invalid' },
    { source: 'local-import', registry: 'local:import', namespace: 'local', version: 'local', status: 'valid' },
    { source: 'local-import', registry: 'https://registry.test', namespace: 'eed', version: '1.0.0', status: 'invalid' },
  ])('validates installation source $source for $registry', async ({ status, ...fields }) => {
    const env = await createTempHome()
    const skill = join(env.cwd, 'skill')
    await mkdir(join(skill, '.asset'), { recursive: true })
    const metadata = { ...fields, slug: 'skill' }
    await writeFile(join(skill, '.asset/metadata.json'), JSON.stringify(metadata))
    const result = await readInstalledSkillMetadata(skill)
    expect(result.status).toBe(status as 'valid' | 'invalid')
    if (result.status === 'valid') expect(result.metadata).toEqual(metadata)
  })

  test.each(['.skillhub', '.ai-asset'])('does not discover or fall back to %s records', async legacy => {
    const env = await createTempHome()
    const skill = join(env.cwd, 'skill')
    const old = { registry: 'https://old.test', namespace: 'eed', slug: 'skill', version: '1.0.0' }
    await mkdir(join(skill, legacy), { recursive: true })
    await writeFile(join(skill, legacy, 'metadata.json'), JSON.stringify(old))
    expect(await readInstalledSkillMetadata(skill)).toEqual({ status: 'missing' })

    await mkdir(join(skill, '.asset'))
    const current = { ...old, registry: 'https://current.test' }
    await writeFile(join(skill, '.asset/metadata.json'), JSON.stringify(current))
    expect(await readInstalledSkillMetadata(skill)).toEqual({ status: 'valid', metadata: current })

    await writeFile(join(skill, '.asset/metadata.json'), '{broken')
    expect((await readInstalledSkillMetadata(skill)).status).toBe('invalid')
  })

})
