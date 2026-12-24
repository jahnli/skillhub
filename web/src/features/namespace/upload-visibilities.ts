import type { Namespace, UploadVisibility } from '@/api/types'

export const uploadVisibilities: readonly UploadVisibility[] = ['PUBLIC', 'NAMESPACE_ONLY', 'PRIVATE']

export const visibilityLabels = {
  PUBLIC: 'publish.visibilityOptions.public',
  NAMESPACE_ONLY: 'publish.visibilityOptions.namespaceOnly',
  PRIVATE: 'publish.visibilityOptions.private',
} as const

export function resolveUploadVisibility(namespace: Namespace | undefined, requested: string, canChoosePrivate: boolean) {
  const allowed = namespace?.uploadVisibilities ?? uploadVisibilities
  const options = uploadVisibilities.filter(value => allowed.includes(value) && (value !== 'PRIVATE' || canChoosePrivate))
  // Keep an existing private selection visible until the uploader explicitly changes it.
  const privateRestricted = requested === 'PRIVATE' && allowed.includes('PRIVATE') && !canChoosePrivate && options.length > 0
  const visibility = privateRestricted ? 'PRIVATE' : options.find(value => value === requested) ?? options[0] ?? ''
  return { options, visibility, privateRestricted }
}
