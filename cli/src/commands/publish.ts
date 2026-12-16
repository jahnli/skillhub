import { translate, translateDiagnostic } from '../shared/i18n'
import { formatSkillCoordinate } from '../shared/skill-name-parser'
import { isPackagedInstallMetadataPath } from '../shared/install-metadata.js'
import { stat, readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { ConfigStore } from '../stores/config-store'
import { CredentialsStore } from '../stores/credentials-store'
import { SkillHubClient } from '../clients/skillhub-client'
import { resolveRegistry, resolveToken } from '../services/registry-service'
import { CliError } from '../shared/errors'
import { DEFAULT_NAMESPACE, EXIT } from '../shared/constants'
import { createZip, isZipFile } from '../platform/archive'
import { inspectPackagedExamples, examplesPreflightLine } from '../services/skill-examples-preflight'
import { assertRegistryCapability, EXACT_ADDRESSING_CAPABILITY } from '../services/capability-service'

export interface PublishCommandOptions {
  namespace?: string
  visibility?: string
  registry?: string
  token?: string
  json?: boolean
  dryRun?: boolean
  versionBump?: string
  changelog?: string | undefined
  /** Update this exact record instead of resolving the slug (REQ-ADDR-05). */
  skillId?: string | undefined
}

export async function publishCommand(path: string, options: PublishCommandOptions): Promise<string> {
  const versionBump = String(options.versionBump ?? 'PATCH').toUpperCase()
  if (versionBump !== 'PATCH' && versionBump !== 'MINOR' && versionBump !== 'MAJOR') {
    throw new CliError('--version-bump must be PATCH, MINOR, or MAJOR', EXIT.usage)
  }
  // Validate local path
  let pathStat
  try {
    pathStat = await stat(path)
  } catch {
    throw new CliError(`path not found: ${path}`, EXIT.filesystem, { path })
  }

  const configStore = new ConfigStore()
  const credentialsStore = new CredentialsStore()
  const registry = resolveRegistry(options, process.env, await configStore.read())
  const token = resolveToken(options, process.env, await credentialsStore.getToken(registry))
  const namespace = options.namespace ?? DEFAULT_NAMESPACE
  const visibility = options.visibility ?? 'public'
  const changelog = String(options.changelog ?? '').trim()
  if (changelog.length > 4000) {
    throw new CliError('--changelog is limited to 4000 characters', EXIT.usage, { length: changelog.length })
  }

  if (!token) {
    throw new CliError('authentication required for publish', EXIT.auth, { next: 'run `ai-asset login`' })
  }

  // Create or read archive
  let archiveBlob: Blob
  let archiveName: string
  if (pathStat.isFile()) {
    if (await isZipFile(path)) {
      const buffer = await readFile(path)
      archiveBlob = new Blob([buffer], { type: 'application/zip' })
      archiveName = basename(path)
    } else {
      throw new CliError(`file must be a zip archive: ${path}`, EXIT.filesystem, { path })
    }
  } else if (pathStat.isDirectory()) {
    archiveBlob = await createZip(path, {
      exclude: isPackagedInstallMetadataPath
    })
    archiveName = `${basename(path)}.zip`
  } else {
    throw new CliError(`path must be a file or directory: ${path}`, EXIT.filesystem, { path })
  }

  const examples = await inspectPackagedExamples(archiveBlob)
  const summary = examplesPreflightLine(examples)
  const client = new SkillHubClient(registry, token)
  if (options.skillId !== undefined) {
    await assertRegistryCapability(
      client,
      EXACT_ADDRESSING_CAPABILITY,
      'registry does not support exact skill selection',
      'upgrade the AI Asset server or remove --skill-id'
    )
  }

  if (options.dryRun) {
    const validation = await client.validatePublish(namespace, archiveBlob, toServerVisibility(visibility), archiveName, false, versionBump)
    const result = { ...validation, ...examples, warnings: [...new Set([...validation.warnings, ...examples.warnings])] }

    if (options.json) {
      if (!result.valid) {
        process.stdout.write(JSON.stringify(result) + '\n')
        throw new CliError('validation failed', EXIT.validation)
      }
      return JSON.stringify(result)
    }

    const lines: string[] = []
    if (result.valid) {
      lines.push(translate('Validation passed'))
    } else {
      lines.push(translate('Validation failed'))
    }
    if (result.resolvedSlug) {
      lines.push(translate('  Slug: {0}', result.resolvedSlug))
    }
    if (result.resolvedVersion) {
      lines.push(translate('  Version: {0}', result.resolvedVersion))
    }
    if (summary) lines.push(translateDiagnostic(summary))
    if (result.errors.length > 0) {
      lines.push(translate('Errors:'))
      for (const error of result.errors) {
        lines.push(`  - ${translateDiagnostic(error)}`)
      }
    }
    if (result.warnings.length > 0) {
      lines.push(translate('Warnings:'))
      for (const warning of result.warnings) {
        lines.push(`  - ${translateDiagnostic(warning)}`)
      }
    }
    if (!result.valid) {
      process.stdout.write(lines.join('\n') + '\n')
      throw new CliError('validation failed', EXIT.validation)
    }
    return lines.join('\n')
  }

  const result = await client.publish(namespace, archiveBlob, toServerVisibility(visibility), archiveName, false, changelog || undefined, options.skillId, versionBump)

  const detailUrl = `${registry}/space/${result.namespace}/${encodeURIComponent(result.slug)}`

  if (options.json) {
    return JSON.stringify({
      ok: true,
      action: 'submitted',
      namespace: result.namespace,
      slug: result.slug,
      version: result.version,
      visibility: result.visibility.toLowerCase(),
      status: result.status,
      detailUrl,
      ...examples
    })
  }
  return [
    translate('Submitted successfully: {0}@{1}', formatSkillCoordinate(result.namespace, result.slug), result.version),
    // A registry older than this CLI does not send a status; do not print "Status: undefined".
    ...(result.status ? [translate('Status: {0}', translate(result.status))] : []),
    translate('Detail: {0}', detailUrl),
    translate('Check the Web page for final publish or review status.'),
    ...(summary ? [translateDiagnostic(summary)] : []),
    ...examples.warnings.map(warning => translate('Warning: {0}', translateDiagnostic(warning)))
  ].join('\n')
}

/**
 * Convert kebab-case visibility to UPPER_SNAKE_CASE for server enum.
 */
function toServerVisibility(visibility: string): string {
  return visibility.toUpperCase().replace(/-/g, '_')
}
