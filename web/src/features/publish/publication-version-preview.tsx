import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/button'

export function PublicationVersionPreview({ ready, loading, failed, currentVersion, version, onRetry }: {
  ready: boolean
  loading: boolean
  failed: boolean
  currentVersion?: string | null
  version?: string
  onRetry: () => void
}) {
  const { t } = useTranslation()
  return (
    <span className="block min-h-5 space-y-1" role="status" aria-live="polite" aria-busy={ready && loading}>
      {!ready ? <span className="block">{t('versionBump.previewSelectPackage')}</span>
        : loading ? null
          : failed || !version ? <span className="block">
            <span>{t('versionBump.previewFailed')}</span>
            <Button type="button" variant="link" size="xs" onClick={onRetry}>{t('versionBump.previewRetry')}</Button>
          </span>
            : <span className="block break-words font-mono">
              <span className="text-muted-foreground">{currentVersion || t('versionBump.noCurrentVersion')}</span>
              <span className="text-muted-foreground">{' → '}</span>
              <span className="font-medium text-primary">{version}</span>
            </span>}
    </span>
  )
}
