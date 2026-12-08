import { translate } from '../shared/i18n'
import { SkillHubClient } from '../clients/skillhub-client'
import { ConfigStore } from '../stores/config-store'
import { CredentialsStore } from '../stores/credentials-store'
import { resolveRegistry, resolveToken } from '../services/registry-service'
import { CliError } from '../shared/errors'
import { EXIT } from '../shared/constants'

export interface WhoamiCommandOptions {
  registry?: string
  token?: string
  json?: boolean
}

export async function whoamiCommand(options: WhoamiCommandOptions): Promise<string> {
  const configStore = new ConfigStore()
  const credentialsStore = new CredentialsStore()
  const registry = resolveRegistry(options, process.env, await configStore.read())
  const token = resolveToken(options, process.env, await credentialsStore.getToken(registry))
  if (!token) {
    throw new CliError('not logged in', EXIT.auth, { registry, next: 'run `ai-asset login`' })
  }
  const user = await new SkillHubClient(registry, token).whoami()
  if (options.json) {
    return JSON.stringify({
      ok: true, registry, handle: user.handle, displayName: user.displayName,
      capabilities: user.capabilities ?? null, legacyCompat: user.legacyCompat ?? false,
      expiresAt: user.expiresAt ?? null
    })
  }
  return [
    translate('Registry: {0}', registry),
    translate('Handle: {0}', user.handle),
    translate('Name: {0}', user.displayName),
    translate('Capabilities: {0}', user.capabilities?.join(', ') ?? translate('unavailable (older server or session)')),
    translate('Legacy compatibility: {0}', translate(user.legacyCompat ? 'yes' : 'no')),
    translate('Expires: {0}', user.expiresAt ?? translate('not reported'))
  ].join('\n')
}
