import { translate } from '../shared/i18n'
import { runDoctor } from '../services/doctor-service'

export interface DoctorCommandOptions {
  json?: boolean
}

export async function doctorCommand(options: DoctorCommandOptions): Promise<string> {
  const result = await runDoctor(process.cwd())
  if (options.json) {
    return JSON.stringify({
      ok: true,
      inventoryPath: result.inventoryPath,
      backupPath: result.backupPath,
      itemsScanned: result.itemsScanned,
      targetsScanned: result.targetsScanned,
      itemsPreserved: result.itemsPreserved,
      targetsPreserved: result.targetsPreserved,
      skipped: result.skipped,
      conflicts: result.conflicts
    })
  }
  const lines = [
    translate('Inventory: {0}', result.inventoryPath),
    result.backupPath ? translate('Backup: {0}', result.backupPath) : null,
    translate('Scanned: {0} items, {1} targets', result.itemsScanned, result.targetsScanned),
    result.itemsPreserved > 0
      ? translate('Preserved (outside scan): {0} items, {1} targets', result.itemsPreserved, result.targetsPreserved)
      : null,
    result.skipped.length > 0 ? translate('Skipped: {0} directories', result.skipped.length) : null,
    result.conflicts.length > 0 ? translate('Conflicts: {0} groups', result.conflicts.length) : null
  ].filter(Boolean)
  return lines.join('\n')
}
