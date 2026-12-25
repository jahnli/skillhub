import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { skillPublisherApi } from '@/api/client'
import type { SkillDetail, SkillSummary } from '@/api/types'
import { useAuth } from '@/features/auth/use-auth'
import { UserAvatarWithText } from '@/shared/components/user-avatar-with-text'
import type { ContactProfile } from '@/shared/lib/avatar-profile'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { getSkillDirectoryProfile as getPublisherProfile } from '@/shared/lib/skill-directory-profile'
import { cn } from '@/shared/lib/utils'

export const BUILTIN_SKILL_PUBLISHER_ID = 'builtin-skill-publisher'

type PublisherProps = {
  skill: SkillSummary
  name: string
  avatarUrl?: string
}

export { getPublisherProfile }

function PublisherAvatar({ name, avatarUrl, card, avatarPending }: Omit<PublisherProps, 'skill'> & {
  card?: ContactProfile
  avatarPending?: boolean
}) {
  const { t, i18n } = useTranslation()
  return (
    <div className="contents" onClick={event => {
      // Portal clicks still bubble through React to the enclosing skill card.
      if (event.target instanceof Element && event.target.closest('.si-hover-card')) event.stopPropagation()
    }}>
      <UserAvatarWithText
        feishuOpenId={card?.feishuOpenId}
        user={{ name, avatarUrl, userId: '' }}
        locale={i18n.resolvedLanguage || i18n.language}
        avatarClassName={avatarPending ? 'invisible' : undefined}
        profile={avatarPending ? undefined : { ...card, name: card?.name || name, avatarUrl: card?.avatarUrl || avatarUrl }}
        preview={{ container: getPortalContainer(), label: t('skillCard.publisherProfile', { name }), side: 'bottom' }}
      />
    </div>
  )
}

export function SkillPublisher(props: PublisherProps) {
  const { user } = useAuth()
  // Directory fields arrive with the list, under the same visibility/session boundary.
  const builtin = props.skill.ownerId === BUILTIN_SKILL_PUBLISHER_ID
  const profile = user && !builtin ? props.skill.publisherProfile : undefined
  return <PublisherAvatar key={JSON.stringify([user?.userId, props.skill.id, props.skill.ownerId])}
    name={props.name} avatarUrl={props.avatarUrl}
    card={profile ? getPublisherProfile(profile, user?.platformRoles) : undefined} />
}

export function SkillDetailPublisher({ skill, className }: {
  skill: Pick<SkillDetail, 'id' | 'namespace' | 'slug' | 'ownerId' | 'ownerDisplayName'>
  className?: string
}) {
  const { t } = useTranslation()
  const { user, isLoading: authLoading } = useAuth()
  const { id, namespace, slug, ownerId, ownerDisplayName } = skill
  const builtin = ownerId === BUILTIN_SKILL_PUBLISHER_ID
  const name = builtin ? t('skillCard.builtinPublisher') : ownerDisplayName?.trim()
  const canLoadProfile = Boolean(user?.userId && ownerId && name && !builtin)
  const { data, isPending } = useQuery({
    queryKey: ['skills', 'publisher', user?.userId, namespace, slug, id, ownerId],
    queryFn: ({ signal }) => skillPublisherApi.getProfile(namespace, slug, id, signal),
    enabled: canLoadProfile,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  })
  if (!name) return null
  const profile = canLoadProfile && data ? getPublisherProfile(data, user?.platformRoles) : undefined
  // An unresolved directory lookup does not mean the publisher has no photo.
  const avatarPending = Boolean(ownerId && !builtin && (authLoading || (canLoadProfile && isPending)))

  return (
    <div role="group" aria-label={t('skillDetail.authorLabel', { name })} className={cn('flex min-w-0', className)}>
      <PublisherAvatar key={JSON.stringify([user?.userId, id, ownerId])}
        name={name} avatarUrl={profile?.avatarUrl ?? undefined} card={profile} avatarPending={avatarPending} />
    </div>
  )
}
