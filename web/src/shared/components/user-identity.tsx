import { useTranslation } from 'react-i18next'
import { UserAvatarWithText } from '@/shared/components/user-avatar-with-text'
import { useAuth } from '@/features/auth/use-auth'
import { avatarProfileForViewer, type ContactProfile } from '@/shared/lib/avatar-profile'
import { getPortalContainer } from '@/shared/lib/portal-container'

interface UserIdentityProps {
  profile: ContactProfile & { name: string; userId: string }
}

export function UserIdentity({ profile }: UserIdentityProps) {
  const { t, i18n } = useTranslation()
  const { user: viewer } = useAuth(false)
  const { name, userId, avatarUrl } = profile
  return (
    <UserAvatarWithText
      feishuOpenId={profile.feishuOpenId}
      user={{ name, userId, avatarUrl: avatarUrl ?? undefined }}
      profile={avatarProfileForViewer(profile, viewer?.platformRoles)}
      locale={i18n.resolvedLanguage || i18n.language}
      preview={{
        container: getPortalContainer(),
        label: t('adminUsers.viewProfile', { username: name }),
        side: typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches ? 'bottom' : undefined,
      }}
    />
  )
}
