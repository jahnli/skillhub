export const BUILTIN_NAMESPACE = 'semi'

export function isBuiltinNamespace(namespace: string): boolean {
  return namespace === BUILTIN_NAMESPACE
}
