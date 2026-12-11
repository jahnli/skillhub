import { UserAvatar, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useTranslation } from 'react-i18next'
import { getPortalContainer } from '@/shared/lib/portal-container'

interface UserIdentityProps {
  onHoverOpen?: () => void | Promise<void>
  profile: UserAvatarProfile & { name: string; userId: string }
}

export function UserIdentity({ profile, onHoverOpen }: UserIdentityProps) {
  const { t, i18n } = useTranslation()
  const { name, userId, avatarUrl } = profile
  return (
    <UserAvatar
      user={{ name, userId, avatarUrl: avatarUrl ?? undefined }}
      nameClassName="text-foreground"
      profile={profile}
      onHoverOpen={onHoverOpen}
      locale={i18n.resolvedLanguage || i18n.language}
      preview={{
        container: getPortalContainer(),
        label: t('adminUsers.viewProfile', { username: name }),
        side: typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 'bottom' : undefined,
      }}
    />
  )
}
