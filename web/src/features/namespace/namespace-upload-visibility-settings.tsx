import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Namespace, UploadVisibility } from '@/api/types'
import { useUpdateNamespaceUploadVisibilities } from '@/shared/hooks/use-namespace-queries'
import { toast } from '@/shared/lib/toast'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import { uploadVisibilities, visibilityLabels } from './upload-visibilities'

export function NamespaceUploadVisibilitySettings({ namespace }: { namespace: Namespace }) {
  const { t } = useTranslation()
  const update = useUpdateNamespaceUploadVisibilities()
  const current = namespace.uploadVisibilities ?? uploadVisibilities
  const [choices, setChoices] = useState<readonly UploadVisibility[]>(current)
  const changed = uploadVisibilities.some(value => choices.includes(value) !== current.includes(value))

  async function save() {
    try {
      await update.mutateAsync({ slug: namespace.slug, uploadVisibilities: [...choices] })
      toast.success(t('namespaceManagement.uploadVisibility.saved'))
    } catch (error) {
      toast.error(t('namespaceManagement.uploadVisibility.failed'), error instanceof Error ? error.message : '')
    }
  }

  return (
    <Card className="space-y-4 p-5">
      <fieldset className="min-w-0 space-y-3" disabled={update.isPending} aria-describedby="upload-visibility-hint">
        <legend className="font-semibold">{t('namespaceManagement.uploadVisibility.title')}</legend>
        <p id="upload-visibility-hint" className="text-sm text-muted-foreground">{t('namespaceManagement.uploadVisibility.hint')}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {uploadVisibilities.map(value => (
            <label key={value} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-ring"
                checked={choices.includes(value)}
                onChange={event => setChoices(event.target.checked ? [...choices, value] : choices.filter(item => item !== value))}
              />
              {t(visibilityLabels[value])}
            </label>
          ))}
        </div>
        {choices.length === 0 && <p role="alert" className="text-sm text-destructive">{t('namespaceManagement.uploadVisibility.required')}</p>}
        {choices.length === 1 && choices[0] === 'PRIVATE' && (
          <p role="status" className="text-sm text-muted-foreground">{t('namespaceManagement.uploadVisibility.privateOnly')}</p>
        )}
      </fieldset>
      <Button type="button" data-analytics-id="namespace.upload.visibility.save" disabled={!changed || !choices.length || update.isPending} onClick={save}>
        {t('namespaceManagement.uploadVisibility.save')}
      </Button>
    </Card>
  )
}
