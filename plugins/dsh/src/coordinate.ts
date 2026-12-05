/** Public coordinates do not change registry namespace/slug parameters. */
export function formatSkillCoordinate(namespace: string, slug: string): string {
  return namespace === 'semi' ? `@semi/${slug}` : `@semi/${namespace}/${slug}`;
}
