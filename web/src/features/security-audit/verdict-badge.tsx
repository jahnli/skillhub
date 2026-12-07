import { useTranslation } from 'react-i18next'
import type { SecurityAuditDisplayState, SecurityVerdict } from './types'
import { cn } from '@/shared/lib/utils'

interface VerdictBadgeProps {
  verdict?: SecurityVerdict
  displayState?: SecurityAuditDisplayState
  compact?: boolean
}

export function VerdictBadge({ verdict, displayState, compact = false }: VerdictBadgeProps) {
  const { t } = useTranslation()
  const state = displayState ?? verdict

  if (!state) {
    return null
  }

  const styles = {
    SCANNING: 'bg-primary/10 text-primary',
    SCAN_FAILED: 'bg-destructive/10 text-destructive',
    SAFE: 'bg-success/10 text-success',
    SUSPICIOUS: 'bg-warning/10 text-warning',
    DANGEROUS: 'bg-destructive/10 text-destructive',
    BLOCKED: 'bg-destructive/10 text-destructive',
  }

  const label = state === 'SCANNING'
    ? t('securityAudit.statusScanning')
    : state === 'SCAN_FAILED'
      ? t('securityAudit.statusScanFailed')
      : t(`securityAudit.verdict.${state}`)

  return (
    <span
      className={cn('rounded-full px-2.5 py-0.5 text-sm font-medium', styles[state], compact && 'rounded px-2 text-xs')}
    >
      {label}
    </span>
  )
}
