import { UserAvatar, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CopyButton } from '@/shared/components/copy-button'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { Button } from '@/shared/ui/button'
import { Tooltip } from '@/shared/ui/tooltip'

interface UserIdentityProps {
  profile: UserAvatarProfile & { name: string; userId: string }
  analyticsId: string
  copyAnalyticsId: string
}

export function UserIdentity({ profile, analyticsId, copyAnalyticsId }: UserIdentityProps) {
  const { t, i18n } = useTranslation()
  const [mode, setMode] = useState<'closed' | 'preview' | 'pinned'>('closed')
  const { name, userId, avatarUrl } = profile
  const label = t('adminUsers.viewProfile', { username: name })
  return (
    <UserAvatar
      user={{ name, userId, ...(avatarUrl && { avatarUrl }) }}
      size={32}
      className="table-user-identity"
      nameClassName="font-medium"
      userIdClassName="flex items-center gap-1"
      profile={profile}
      locale={i18n.resolvedLanguage || i18n.language}
      preview={{
        open: mode !== 'closed',
        label,
        container: getPortalContainer(),
        side: typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 'bottom' : 'right',
        onOpenChange(open, details) {
          if (mode === 'pinned' && (details.reason === 'trigger-hover' || details.reason === 'trigger-focus')) {
            details.cancel()
            return
          }
          setMode(open ? 'preview' : 'closed')
        },
        renderTrigger: image => (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-haspopup="dialog"
            aria-expanded={mode !== 'closed'}
            data-analytics-id={analyticsId}
            className="h-8 w-8 shrink-0 rounded-full p-0"
            onClick={() => setMode(current => current === 'pinned' ? 'closed' : 'pinned')}
          >
            {image}
          </Button>
        ),
      }}
      renderText={(text, field) => (
        <>
          <Tooltip text={text} onlyWhenTruncated>
            <span className={field === 'userId' ? 'truncate font-mono' : 'block truncate'} tabIndex={0}>{text}</span>
          </Tooltip>
          {field === 'userId' && (
            <CopyButton
              analyticsId={copyAnalyticsId}
              text={text}
              ariaLabel={t('adminUsers.copyUserId', { username: name })}
              className="h-6 shrink-0 border-0 bg-transparent px-1 text-xs text-muted-foreground shadow-none"
            />
          )}
        </>
      )}
    />
  )
}
