import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/button'

export function PublicationVersionPreview({ ready, loading, failed, version, onRetry }: {
  ready: boolean
  loading: boolean
  failed: boolean
  version?: string
  onRetry: () => void
}) {
  const { t } = useTranslation()
  return (
    <span className="block space-y-1" role="status" aria-live="polite">
      {!ready ? <span className="block">{t('versionBump.previewSelectPackage')}</span>
        : loading ? <span className="block">{t('versionBump.previewLoading')}</span>
          : failed || !version ? <span className="block">
            <span>{t('versionBump.previewFailed')}</span>
            <Button type="button" variant="link" size="xs" onClick={onRetry}>{t('versionBump.previewRetry')}</Button>
          </span>
            : <span className="block break-all font-mono text-foreground">{t('versionBump.previewVersion', { version })}</span>}
      {ready && <span className="block">{t('versionBump.previewNotice')}</span>}
    </span>
  )
}
