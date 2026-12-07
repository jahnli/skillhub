/** Installer-owned records. Authored .skillhub/examples.json keeps its package path. */
export const INSTALL_METADATA_DIR = '.ai-asset'
export const INSTALL_METADATA_PATH = `${INSTALL_METADATA_DIR}/metadata.json`

export function isInstallMetadataPath(path: string): boolean {
  return path.toLowerCase() === INSTALL_METADATA_PATH
}

export function isReservedInstallMetadataPath(path: string): boolean {
  const key = path.toLowerCase()
  return ['.ai-asset', '.skillhub'].some(directory => key === directory
    || key === `${directory}/metadata.json` || key.startsWith(`${directory}/metadata.json/`))
}

/** Neither installer record belongs in a published package, including an obsolete local record. */
export function isPackagedInstallMetadataPath(path: string): boolean {
  return isInstallMetadataPath(path) || path.toLowerCase() === '.skillhub/metadata.json'
}
