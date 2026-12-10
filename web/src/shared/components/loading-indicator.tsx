import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'

export function LoadingIndicator({ label, className }: { label?: string; className?: string }) {
  const { t } = useTranslation()

  return (
    <span role="status" className={cn('inline-flex shrink-0 items-center align-middle text-muted-foreground', className)}>
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
      <span className="sr-only">{label ?? t('common.loading')}</span>
    </span>
  )
}
