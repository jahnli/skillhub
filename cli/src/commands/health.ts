import { translate, translateDiagnostic } from '../shared/i18n'
import { runHealth, type HealthOptions } from '../services/health-service'

export interface HealthCommandOptions extends HealthOptions { json?: boolean }

export async function healthCommand(options: HealthCommandOptions): Promise<{ output: string; exitCode: number }> {
  const report = await runHealth(options)
  if (options.json) return { output: JSON.stringify(report), exitCode: report.exitCode }
  const labels = { pass: 'PASS', warn: 'WARN', fail: 'FAIL', skipped: 'SKIP' }
  const lines = [
    translate('Health: {0}', translate(report.ok ? report.checks.some(check => check.status === 'warn') ? 'OK (with warnings)' : 'OK' : 'FAILED')),
    translate('Registry: {0} ({1})', report.registry ?? translate('unresolved'), translate(report.registrySource ?? 'unavailable')),
    translate('Credential source: {0}', translate(report.credentialSource)),
    translate('Config: {0}', report.paths.config ?? translate('unavailable')),
    translate('Credentials: {0}', report.paths.credentials ?? translate('unavailable')),
    translate('Inventory: {0}', report.paths.inventory ?? translate('unavailable')),
    '',
    ...report.checks.flatMap(check => [
      `[${translate(labels[check.status])}] ${check.id} (${check.code}): ${translateDiagnostic(check.message)}`,
      ...(check.next ? [translate('  Next: {0}', translateDiagnostic(check.next))] : [])
    ]),
    '',
    translate('Read-only diagnosis. No state was repaired, no login was started, and write permissions were not certified.')
  ]
  return { output: lines.join('\n'), exitCode: report.exitCode }
}
