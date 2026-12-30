import { TransferFailureDialog } from './transfer-failure-dialog'
import { UserSummary } from '@/shared/components/user-summary'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { useHandoverCapabilities, useHandoverRecipients, useStartHandover } from '@/shared/hooks/use-handover-queries'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Textarea } from '@/shared/ui/textarea'
import { toast } from '@/shared/lib/toast'
import type { HandoverKind, HandoverRecipient } from '@/api/handover'

const REASON_REQUIRED_KINDS: HandoverKind[] = ['RECOVERY', 'GOVERNANCE']

export interface HandoverDialogTarget {
  skillId: number
  skillName: string
}

/**
 * Starts a handover for one Skill (REQ-HO-01).
 *
 * The server decides which kinds this user may start and which members may receive the Skill; the
 * dialog only renders those answers. Eligibility is re-checked again when the owner confirms.
 */
export function SkillHandoverDialog({
  target,
  onClose,
  onCloseAutoFocus,
}: {
  target: HandoverDialogTarget | null
  onClose: () => void
  onCloseAutoFocus?: (event: Event) => void
}) {
  const { t } = useTranslation()
  const submitButton = useRef<HTMLButtonElement>(null)
  const [keyword, setKeyword] = useState('')
  const [reason, setReason] = useState('')
  const [selection, setSelection] = useState<{ kind: HandoverKind; user: HandoverRecipient } | null>(null)
  const [error, setError] = useState('')
  const debouncedKeyword = useDebounce(keyword.trim(), 300)
  const capabilities = useHandoverCapabilities(target?.skillId, Boolean(target))
  const mutation = useStartHandover()

  const kinds = capabilities.data?.kinds ?? []
  // Older servers can also advertise a namespace handover for a personal Skill.
  const effectiveKind = kinds.includes('TRANSFER') ? 'TRANSFER' : kinds[0]
  const transfer = effectiveKind === 'TRANSFER'
  const selected = selection && selection.kind === effectiveKind ? selection.user : null
  const canSearch = Boolean(target && effectiveKind) && !mutation.isPending && !mutation.isSuccess
  const recipients = useHandoverRecipients(target?.skillId, debouncedKeyword, 0, canSearch, effectiveKind)
  const reasonRequired = REASON_REQUIRED_KINDS.includes(effectiveKind)
  const options = recipients.data?.items ?? []
  const canSubmit = Boolean(target && selected?.userId && effectiveKind && (!reasonRequired || reason.trim()))

  const close = () => {
    setKeyword('')
    setReason('')
    setSelection(null)
    setError('')
    onClose()
  }

  const submit = async () => {
    if (!target || !selected?.userId || !effectiveKind || mutation.isPending) return
    setError('')
    try {
      await mutation.mutateAsync({
        skillId: target.skillId,
        kind: effectiveKind,
        toUserId: selected.userId,
        reason: reason.trim() || undefined,
      })
      if (transfer) {
        toast.success(t('handover.transfer.success'), t('handover.transfer.sent', { skill: target.skillName, user: selected.userId }))
      } else {
        toast.success(t('handover.requestSentTitle'), t('handover.requestSentDescription', { skill: target.skillName }))
      }
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t(transfer ? 'handover.transfer.failed' : 'handover.requestFailed'))
    }
  }

  const unavailable = capabilities.isSuccess && kinds.length === 0
  // An existing pending request and a missing permission are different problems with different
  // next steps, so the server's pendingRequestId splits the merged message (REQ-HO-01).
  const hasPendingRequest = capabilities.isSuccess && capabilities.data?.pendingRequestId != null

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !mutation.isPending) close() }}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} closeAnalyticsId="skill.handover.cancel">
        <DialogHeader>
          <DialogTitle>{t(transfer ? 'handover.kind.TRANSFER' : 'handover.title')}</DialogTitle>
          <DialogDescription>{effectiveKind && t(transfer ? 'handover.transfer.intro' : 'handover.dialogDescription', { skill: target?.skillName ?? '' })}</DialogDescription>
        </DialogHeader>

        {capabilities.isLoading ? (
          <p className="text-sm text-muted-foreground"><LoadingIndicator label={t('handover.capabilitiesLoading')} /></p>
        ) : capabilities.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm text-destructive">{t('handover.capabilitiesFailed')}</p>
            <Button size="sm" variant="outline" data-analytics-id="skill.handover.capabilities.retry" disabled={capabilities.isFetching} onClick={() => void capabilities.refetch()}>
              {t('handover.retry')}
            </Button>
          </div>
        ) : unavailable ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {hasPendingRequest ? t('handover.unavailablePending') : t('handover.unavailableNoPermission')}
            </p>
            {hasPendingRequest && (
              <Link to="/dashboard/handover" data-analytics-id="skill.handover.view.requests" className="inline-block text-sm text-primary hover:underline">
                {t('handover.viewAllRequests')}
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t(transfer ? 'handover.transfer.owner' : 'handover.recipientLabel')}</span>
              <span className="relative block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  data-analytics-id="skill.handover.recipient.search"
                  disabled={mutation.isPending}
                  type="search"
                  className="pl-9"
                  value={keyword}
                  onChange={(event) => {
                    setKeyword(event.target.value)
                    setSelection(null)
                  }}
                  placeholder={t(transfer ? 'handover.transfer.search' : 'handover.recipientPlaceholder')}
                  aria-label={t(transfer ? 'handover.transfer.search' : 'handover.recipientPlaceholder')}
                />
              </span>
            </label>

            <div role="listbox" aria-label={t(transfer ? 'handover.transfer.owner' : 'handover.recipientLabel')} className="max-h-56 overflow-y-auto rounded-lg border border-border/70">
              {recipients.isLoading || keyword.trim() !== debouncedKeyword ? <p className="p-3 text-sm text-muted-foreground"><LoadingIndicator label={t('handover.recipientsLoading')} /></p>
                : recipients.isError ? (
                  <div className="space-y-2 p-3">
                    <p role="alert" className="text-sm text-destructive">{t('handover.recipientsFailed')}</p>
                    <Button size="sm" variant="outline" data-analytics-id="skill.handover.recipients.retry" disabled={recipients.isFetching} onClick={() => void recipients.refetch()}>
                      {t('handover.retry')}
                    </Button>
                  </div>
                )
                  : options.length === 0 ? <p className="p-3 text-sm text-muted-foreground">{t('handover.recipientsEmpty')}</p>
                    : options.map((option) => {
                      const active = selected?.userId === option.userId
                      return (
                        <button
                          key={option.userId}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-analytics-id="skill.handover.recipient"
                          disabled={mutation.isPending}
                          onClick={() => setSelection({ kind: effectiveKind, user: option })}
                          className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/60 ${active ? 'bg-muted' : ''}`}
                        >
                          <UserSummary name={option.displayName || option.userId} inline />
                          {transfer && <span className="min-w-0 break-all text-xs text-muted-foreground">{option.userId}</span>}
                          {option.role && <span className="shrink-0 text-xs text-muted-foreground">
                            {t(`members.role${option.role === 'OWNER' ? 'Owner' : option.role === 'ADMIN' ? 'Admin' : 'Member'}`)}
                          </span>}
                        </button>
                      )
                    })}
            </div>

            <label className="block space-y-1 text-sm">
              <span className="font-medium">
                {t('handover.reasonLabel')}{reasonRequired ? '' : ` (${t('handover.optional')})`}
              </span>
              <Textarea
                data-analytics-id="skill.handover.reason"
                disabled={mutation.isPending}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={4000}
                placeholder={transfer ? undefined : t('handover.reasonPlaceholder')}
                aria-required={reasonRequired}
              />
            </label>

            {transfer && selected && (
              <p className="break-all text-sm font-medium" aria-live="polite">
                {t('handover.transfer.owner')} · {selected.displayName && `${selected.displayName} `}({selected.userId})
              </p>
            )}
            {error && transfer && (
              <TransferFailureDialog
                message={error}
                onClose={() => setError('')}
                onCloseAutoFocus={(event) => {
                  event.preventDefault()
                  submitButton.current?.focus()
                }}
              />
            )}
            {error && !transfer && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <p className="text-xs text-muted-foreground">
              {transfer && capabilities.data?.hasLinkedGlobalCopy && <>{t('handover.transfer.linkedCopy')} </>}
              {t(transfer ? 'handover.transfer.note' : 'handover.acceptanceNote')}
            </p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={mutation.isPending}>{t('dialog.cancel')}</Button>
          {effectiveKind && (
            <Button ref={submitButton} type="button" data-analytics-id="skill.handover.submit" onClick={submit}
              disabled={!canSubmit || mutation.isPending}>
              {mutation.isPending ? t(transfer ? 'dialog.processing' : 'handover.sending') : t(transfer ? 'handover.transfer.send' : 'handover.send')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
