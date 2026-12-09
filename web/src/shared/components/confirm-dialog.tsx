import { ReactNode, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

interface ConfirmDialogProps {
  confirmAnalyticsId?: string
  cancelAnalyticsId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string | ReactNode
  children?: ReactNode
  contentClassName?: string
  headerClassName?: string
  footerClassName?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  onConfirm: () => void | boolean | Promise<void | boolean>
  contentTestId?: string
  confirmButtonTestId?: string
  closeOnConfirm?: boolean
  onCloseAutoFocus?: (event: Event) => void
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  contentClassName,
  headerClassName,
  footerClassName,
  confirmText,
  cancelText,
  variant = 'default',
  onConfirm,
  contentTestId,
  confirmButtonTestId,
  confirmAnalyticsId,
  cancelAnalyticsId,
  closeOnConfirm = true,
  onCloseAutoFocus,
}: ConfirmDialogProps) {
  const { t } = useTranslation()
  const openRef = useRef(open)
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  openRef.current = open
  const resolvedConfirmText = confirmText ?? t('dialog.confirm')
  const resolvedCancelText = cancelText ?? t('dialog.cancel')

  const handleConfirm = async () => {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    try {
      const confirmed = await onConfirm()
      // Skip close if the caller already closed (e.g. publish success + navigate).
      if (confirmed !== false && closeOnConfirm && openRef.current) onOpenChange(false)
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pendingRef.current) onOpenChange(next) }}>
      <DialogContent className={contentClassName} onCloseAutoFocus={onCloseAutoFocus} closeAnalyticsId={cancelAnalyticsId} data-testid={contentTestId} aria-label={title} hideClose={pending}>
        <DialogHeader className={cn('min-w-0 text-center sm:text-center', headerClassName)}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription className="break-all">{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter className={cn('sm:justify-center sm:space-x-3', footerClassName)}>
          <Button data-analytics-id={cancelAnalyticsId} variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {resolvedCancelText}
          </Button>
          <Button data-analytics-id={confirmAnalyticsId} data-testid={confirmButtonTestId} variant={variant} disabled={pending} onClick={handleConfirm}>
            {pending ? t('dialog.processing') : resolvedConfirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
