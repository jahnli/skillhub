import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'

interface TransferFailureDialogProps {
  message: string
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}

export function TransferFailureDialog({ message, onClose, onCloseAutoFocus }: TransferFailureDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} closeAnalyticsId="skill.transfer.failure.dismiss">
        <DialogHeader>
          <DialogTitle>{t('handover.transfer.failed')}</DialogTitle>
          <DialogDescription className="break-words">{message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" data-analytics-id="skill.transfer.failure.close" onClick={onClose}>{t('dialog.close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
