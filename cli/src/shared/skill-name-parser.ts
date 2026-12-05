import { DEFAULT_NAMESPACE, EXIT } from './constants'
import { CliError } from './errors'

export interface ParsedSkillName {
  namespace: string
  slug: string
}

interface ParsedCoordinate {
  namespace?: string
  slug: string
}

function invalidCoordinate(skillName: string): CliError {
  return new CliError(`invalid skill coordinate "${skillName}"; use @semi/<skill> or @semi/<namespace>/<skill>`, EXIT.usage)
}

/** Public coordinates are separate from storage keys and HTTP namespace/slug paths. */
export function formatSkillCoordinate(namespace: string, slug: string): string {
  return namespace === DEFAULT_NAMESPACE ? `@semi/${slug}` : `@semi/${namespace}/${slug}`
}

function parseCoordinate(skillName: string): ParsedCoordinate {
  const segment = /^[\p{L}\p{N}\p{So}]+(?:-[\p{L}\p{N}\p{So}]+)*$/u
  if (skillName.startsWith('@semi/')) {
    const parts = skillName.slice('@semi/'.length).split('/')
    if (parts.some(part => !segment.test(part) || /[A-Z]/.test(part))) throw invalidCoordinate(skillName)
    if (parts.length === 1) return { namespace: DEFAULT_NAMESPACE, slug: parts[0]! }
    if (parts.length === 2 && parts[0] !== DEFAULT_NAMESPACE) {
      return { namespace: parts[0]!, slug: parts[1]! }
    }
    throw invalidCoordinate(skillName)
  }

  if (!segment.test(skillName) || /[A-Z]/.test(skillName)) throw invalidCoordinate(skillName)
  return { slug: skillName }
}

export function parseSkillName(skillName: string, defaultNamespace = DEFAULT_NAMESPACE): ParsedSkillName {
  const parsed = parseCoordinate(skillName)
  return {
    namespace: parsed.namespace ?? defaultNamespace,
    slug: parsed.slug
  }
}

/** Return whether a skill coordinate explicitly includes a namespace. */
export function hasExplicitNamespace(skillName: string): boolean {
  return parseCoordinate(skillName).namespace !== undefined
}

/** Resolve a skill coordinate and an optional command-line namespace into one registry identity. */
export function resolveSkillName(skillName: string, explicitNamespace?: string): ParsedSkillName {
  const parsed = parseCoordinate(skillName)

  if (
    parsed.namespace !== undefined &&
    explicitNamespace !== undefined &&
    parsed.namespace !== explicitNamespace
  ) {
    throw new CliError(
      `skill coordinate namespace "${parsed.namespace}" conflicts with --namespace "${explicitNamespace}"`,
      EXIT.usage
    )
  }

  return {
    namespace: parsed.namespace ?? explicitNamespace ?? DEFAULT_NAMESPACE,
    slug: parsed.slug
  }
}
