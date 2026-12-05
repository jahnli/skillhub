export const BUILTIN_NAMESPACE = 'semi'

export function isBuiltinNamespace(namespace: string): boolean {
  return namespace === BUILTIN_NAMESPACE
}

export function formatNamespaceLabel(namespace: string, displayName: string | undefined, groupName: string): string {
  return isBuiltinNamespace(namespace) ? groupName : `${groupName} / ${displayName?.trim() || namespace}`
}
