import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { VersionBump } from '@/api/types'
import { ConfirmDialog } from '@/shared/components/confirm-dialog'

export function PublishConfirmationDialog({ open, onOpenChange, displayName, coordinate, versionBump, versionPreview, visibilityLabel, requiresPlatformReview, shortDescription, onConfirm }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  displayName: string
  coordinate: string
  versionBump: VersionBump
  versionPreview: ReactNode
  visibilityLabel: string
  requiresPlatformReview: boolean
  shortDescription: string
  onConfirm: () => void
}) {
  const { t } = useTranslation()
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('publish.confirmDetails')}
      description={t('publish.confirmHint')}
      confirmText={t(requiresPlatformReview ? 'publish.submitForReview' : 'publish.confirm')}
      cancelText={t('publish.backToEdit')}
      onConfirm={onConfirm}
      contentClassName="flex w-[min(calc(100vw-2rem),42rem)] flex-col overflow-hidden"
      headerClassName="shrink-0 pr-6 text-left sm:text-left"
      footerClassName="shrink-0 flex-row justify-end border-t pt-4 sm:justify-end sm:space-x-0"
    >
      <div className="min-h-0 space-y-5 overflow-y-auto [overflow-wrap:anywhere]">
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold leading-7">{displayName}</h3>
          <p className="font-mono text-xs leading-5 text-muted-foreground">{coordinate}</p>
        </div>
        <section aria-label={t('versionBump.label')} className="space-y-3 rounded-lg border bg-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">{t('versionBump.label')}</h3>
            <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">
              {t(`versionBump.${versionBump}.label`)}<span className="font-mono">{versionBump}</span>
            </span>
          </div>
          <div className="text-sm leading-6 [&_.font-mono]:text-sm">{versionPreview}</div>
        </section>
        <dl className="flex items-start justify-between gap-4 text-sm leading-6">
          <dt className="shrink-0 text-muted-foreground">{t('publish.visibility')}</dt>
          <dd className="text-right font-medium">{visibilityLabel}</dd>
        </dl>
        {shortDescription && <section aria-label={t('publish.shortDescription')} className="space-y-2 border-t pt-4">
          <h3 className="text-xs font-medium text-muted-foreground">{t('publish.shortDescription')}</h3>
          <p className="whitespace-pre-wrap text-sm leading-6">{shortDescription}</p>
        </section>}
        <p className="text-xs leading-5 text-muted-foreground">{t(requiresPlatformReview ? 'publish.reviewNotice.global' : 'publish.confirmProcessing')}</p>
      </div>
    </ConfirmDialog>
  )
}
