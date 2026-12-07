/** Installer-owned records. Authored .skillhub/examples.json keeps its package path. */
export const INSTALL_METADATA_DIR = '.asset'
export const INSTALL_METADATA_PATH = `${INSTALL_METADATA_DIR}/metadata.json`
export const RESERVED_METADATA_DIRS = [INSTALL_METADATA_DIR, '.ai-asset', '.skillhub']

export function isInstallMetadataPath(path: string): boolean {
  return path.toLowerCase() === INSTALL_METADATA_PATH
}

export function isReservedInstallMetadataPath(path: string): boolean {
  const key = path.toLowerCase()
  return RESERVED_METADATA_DIRS.some(directory => key === directory
    || key === `${directory}/metadata.json` || key.startsWith(`${directory}/metadata.json/`))
}

/** Current and obsolete private records must never be published. */
export function isPackagedInstallMetadataPath(path: string): boolean {
  return [INSTALL_METADATA_PATH, '.ai-asset/metadata.json', '.skillhub/metadata.json'].includes(path.toLowerCase())
}
