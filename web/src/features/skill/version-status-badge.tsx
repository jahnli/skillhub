import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'

type VersionStatus =
  | 'DRAFT'
  | 'SCANNING'
  | 'SCAN_FAILED'
  | 'UPLOADED'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'YANKED'

const statusStyles: Record<VersionStatus, string> = {
  PUBLISHED:
    'border-success/30 bg-success/10 text-success',
  UPLOADED:
    'border-primary/30 bg-primary/10 text-primary',
  PENDING_REVIEW:
    'border-warning/30 bg-warning/10 text-warning',
  REJECTED:
    'border-destructive/30 bg-destructive/10 text-destructive',
  SCANNING:
    'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-400',
  SCAN_FAILED:
    'border-destructive/30 bg-destructive/10 text-destructive',
  YANKED:
    'border-border/60 bg-secondary/40 text-muted-foreground',
  DRAFT:
    'border-border/60 bg-secondary/40 text-muted-foreground',
}

const i18nKeys: Record<VersionStatus, string> = {
  DRAFT: 'skillDetail.versionStatusDraft',
  SCANNING: 'skillDetail.versionStatusScanning',
  SCAN_FAILED: 'skillDetail.versionStatusScanFailed',
  UPLOADED: 'skillDetail.versionStatusUploaded',
  PENDING_REVIEW: 'skillDetail.versionStatusPendingReview',
  PUBLISHED: 'skillDetail.versionStatusPublished',
  REJECTED: 'skillDetail.versionStatusRejected',
  YANKED: 'skillDetail.versionStatusYanked',
}

/** Color-coded row styles (left-border + subtle background) for version cards. */
export const versionRowStyles: Record<VersionStatus, string> = {
  UPLOADED:
    'border-l-[3px] !border-l-primary bg-primary/[0.03]',
  PENDING_REVIEW:
    'border-l-[3px] !border-l-warning bg-warning/[0.03]',
  REJECTED:
    'border-l-[3px] !border-l-destructive bg-destructive/[0.04]',
  SCANNING:
    'border-l-[3px] !border-l-purple-500 bg-purple-500/[0.03]',
  SCAN_FAILED:
    'border-l-[3px] !border-l-destructive bg-destructive/[0.04]',
  PUBLISHED: '',
  YANKED: '',
  DRAFT: '',
}

export function getVersionRowStyle(status?: string): string {
  if (!status) return ''
  return versionRowStyles[status as VersionStatus] ?? ''
}

export function VersionStatusBadge({
  status,
  className,
}: {
  status?: string
  className?: string
}) {
  const { t } = useTranslation()
  if (!status) return null

  const style = statusStyles[status as VersionStatus] ?? statusStyles.DRAFT
  const label = i18nKeys[status as VersionStatus]
    ? t(i18nKeys[status as VersionStatus])
    : status

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        style,
        className,
      )}
    >
      {label}
    </span>
  )
}
