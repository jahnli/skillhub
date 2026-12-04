import { UserAvatar } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CopyButton } from '@/shared/components/copy-button'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { Button } from '@/shared/ui/button'
import { Tooltip } from '@/shared/ui/tooltip'
import { getAdminUserHoverCard } from './admin-user-profile'
import type { AdminUser } from './use-admin-users'

export function AdminUserAvatar({ user, roles }: { user: AdminUser; roles: string[] }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'closed' | 'preview' | 'pinned'>('closed')
  const card = getAdminUserHoverCard(user, roles, t)
  const label = t('adminUsers.viewProfile', { username: user.username })
  return (
    <UserAvatar
      user={{ name: user.username, userId: user.userId, ...(card.avatarUrl && { avatarUrl: card.avatarUrl }) }}
      size={32}
      className="admin-user-identity md:max-w-60"
      nameClassName="font-medium"
      userIdClassName="flex items-center gap-1"
      hoverCard={card}
      hoverClassName="admin-user-profile"
      preview={{
        open: mode !== 'closed',
        label,
        container: getPortalContainer(),
        side: typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches ? 'bottom' : 'right',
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
            data-analytics-id="admin.user.profile.open"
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
              analyticsId="admin.user.identifier.copy"
              text={text}
              ariaLabel={t('adminUsers.copyUserId', { username: user.username })}
              className="h-6 shrink-0 border-0 bg-transparent px-1 text-xs text-muted-foreground shadow-none"
            />
          )}
        </>
      )}
    />
  )
}
