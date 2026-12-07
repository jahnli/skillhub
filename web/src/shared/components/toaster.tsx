import { createPortal } from 'react-dom'
import type { CSSProperties } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Toaster as Sonner } from 'sonner'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { CENTER_TOASTER_ID } from '@/shared/lib/toast'

export function Toaster() {
  const { t } = useTranslation()
  const node = (
    <div translate="no">
      <Sonner
        id={CENTER_TOASTER_ID}
        position="top-center"
        className="app-toaster !z-[100]"
        closeButton
        richColors
        duration={5000}
        offset={32}
        mobileOffset={16}
        visibleToasts={3}
        containerAriaLabel={t('notification.title')}
        icons={{
          success: <CheckCircle2 aria-hidden="true" className="h-4 w-4" />,
          info: <Info aria-hidden="true" className="h-4 w-4" />,
          warning: <AlertTriangle aria-hidden="true" className="h-4 w-4" />,
          error: <XCircle aria-hidden="true" className="h-4 w-4" />,
        }}
        style={{
          fontFamily: 'var(--font-sans)',
          '--normal-bg': 'hsl(var(--popover))',
          '--normal-text': 'hsl(var(--popover-foreground))',
          '--normal-border': 'hsl(var(--border))',
          // Layer the status tint over an opaque surface, including on older browsers.
          '--success-bg': 'linear-gradient(hsl(var(--success) / 0.16), hsl(var(--success) / 0.16)), hsl(var(--popover))',
          '--success-border': 'hsl(var(--success) / 0.35)',
          '--success-text': 'hsl(var(--success))',
          '--info-bg': 'linear-gradient(hsl(var(--info) / 0.16), hsl(var(--info) / 0.16)), hsl(var(--popover))',
          '--info-border': 'hsl(var(--info) / 0.35)',
          '--info-text': 'hsl(var(--info))',
          '--warning-bg': 'linear-gradient(hsl(var(--warning) / 0.18), hsl(var(--warning) / 0.18)), hsl(var(--popover))',
          '--warning-border': 'hsl(var(--warning) / 0.38)',
          '--warning-text': 'hsl(var(--warning))',
          '--error-bg': 'linear-gradient(hsl(var(--destructive) / 0.16), hsl(var(--destructive) / 0.16)), hsl(var(--popover))',
          '--error-border': 'hsl(var(--destructive) / 0.35)',
          '--error-text': 'hsl(var(--destructive))',
          '--border-radius': 'var(--radius)',
          '--toast-close-button-start': 'auto',
          '--toast-close-button-end': '0',
          '--toast-close-button-transform': 'translate(35%, -35%)',
        } as CSSProperties}
        toastOptions={{
          toasterId: CENTER_TOASTER_ID,
          closeButtonAriaLabel: t('dialog.close'),
          classNames: {
            title: '!text-foreground text-left font-medium',
            description: '!text-muted-foreground text-left',
            content: 'min-w-0 text-left',
            closeButton: '!border-border !bg-popover !text-muted-foreground hover:!bg-accent hover:!text-foreground',
            actionButton: '!bg-primary !text-primary-foreground',
            cancelButton: '!bg-muted !text-muted-foreground',
          },
        }}
      />
    </div>
  )

  const host = typeof document !== 'undefined' ? getPortalContainer() : undefined
  if (host) {
    return createPortal(node, host)
  }
  return node
}
