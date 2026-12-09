import { BUILTIN_NAMESPACE, isBuiltinNamespace } from './builtin-namespace'

export function formatNamespaceCoordinate(namespace: string): string {
  return isBuiltinNamespace(namespace) ? '@semi' : `@semi/${namespace}`
}

/** Format a public identity without changing namespace keys or HTTP routes. */
export function formatSkillCoordinate(namespace: string, slug: string): string {
  return `${formatNamespaceCoordinate(namespace)}/${slug}`
}

export function parseSkillCoordinate(coordinate?: string): { namespace: string; slug: string } | null {
  if (!coordinate?.startsWith('@semi/')) return null
  const parts = coordinate.slice('@semi/'.length).split('/')
  if (parts.some(part => !/^[\p{L}\p{N}\p{So}]+(?:-[\p{L}\p{N}\p{So}]+)*$/u.test(part) || /[A-Z]/.test(part))) return null
  if (parts.length === 1) return { namespace: BUILTIN_NAMESPACE, slug: parts[0] }
  if (parts.length === 2 && parts[0] !== BUILTIN_NAMESPACE) {
    return { namespace: parts[0], slug: parts[1] }
  }
  return null
}
