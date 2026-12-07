import { useTranslation } from 'react-i18next'
import type { FindingSeverity } from './types'

interface SeverityBadgeProps {
  severity: FindingSeverity
}

export function SeverityBadge({ severity }: SeverityBadgeProps) {
  const { t } = useTranslation()

  const styles = {
    CRITICAL: 'bg-destructive/10 text-destructive',
    HIGH: 'bg-destructive/10 text-destructive',
    MEDIUM: 'bg-warning/10 text-warning',
    LOW: 'bg-primary/10 text-primary',
    INFO: 'bg-gray-500/10 text-gray-700 dark:text-gray-400',
  }

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[severity]}`}
    >
      {t(`securityAudit.severity.${severity}`)}
    </span>
  )
}
