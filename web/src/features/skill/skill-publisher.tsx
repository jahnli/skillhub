import { UserAvatar, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { buildApiUrl, skillPublisherApi } from '@/api/client'
import type { SkillDetail, SkillSummary, SkillPublisherProfile } from '@/api/types'
import { useAuth } from '@/features/auth/use-auth'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { avatarProfileRoles } from '@/shared/lib/avatar-profile'
import { cn } from '@/shared/lib/utils'

export const BUILTIN_SKILL_PUBLISHER_ID = 'builtin-skill-publisher'

type PublisherProps = {
  skill: SkillSummary
  name: string
  avatarUrl?: string
}

function imageUrl(value?: string) {
  const url = value?.trim()
  return url?.startsWith('/') && !url.startsWith('//') ? buildApiUrl(url) : url || undefined
}

export function getPublisherProfile(profile: SkillPublisherProfile): UserAvatarProfile {
  return {
    name: profile.displayName,
    userId: profile.username,
    avatarUrl: imageUrl(profile.avatarUrl),
    company: profile.company,
    description: profile.bio,
    gender: profile.gender,
    roles: avatarProfileRoles(profile.platformRoles),
    department: profile.departmentPaths?.map(value => value.trim()).filter(Boolean).join('\n') || profile.department,
    employeeNumber: profile.employeeNumber,
    jobTitle: profile.jobTitle,
    jobLevel: profile.jobLevel,
    hireDate: profile.hireDate,
    jobDescription: profile.jobDescription,
    email: profile.email,
    phone: profile.phone,
    birthday: profile.birthday,
    ethnicity: profile.ethnicity,
  }
}

function PublisherAvatar({ name, avatarUrl, card, builtin, size = 20 }: Omit<PublisherProps, 'skill'> & {
  card?: UserAvatarProfile
  size?: number
  builtin: boolean
}) {
  const { t, i18n } = useTranslation()
  return (
    <div className="contents" onClick={event => {
      // Portal clicks still bubble through React to the enclosing skill card.
      if (event.target instanceof Element && event.target.closest('.si-hover-card')) event.stopPropagation()
    }}>
      <UserAvatar
        user={{ name, avatarUrl, userId: '' }}
        size={size}
        className="skill-publisher-identity"
        avatarClassName={builtin ? '!bg-primary !text-primary-foreground [&>span]:block [&>span]:leading-none [&>span]:-translate-y-px' : undefined}
        locale={i18n.resolvedLanguage || i18n.language}
        profile={{ ...card, name: card?.name || name, avatarUrl: card?.avatarUrl || avatarUrl }}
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
    builtin={builtin} name={props.name} avatarUrl={props.avatarUrl}
    card={profile ? getPublisherProfile(profile) : undefined} />
}

export function SkillDetailPublisher({ skill, className }: {
  skill: Pick<SkillDetail, 'id' | 'namespace' | 'slug' | 'ownerId' | 'ownerDisplayName'>
  className?: string
}) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { id, namespace, slug, ownerId, ownerDisplayName } = skill
  const builtin = ownerId === BUILTIN_SKILL_PUBLISHER_ID
  const name = builtin ? t('skillCard.builtinPublisher') : ownerDisplayName?.trim()
  const canLoadProfile = Boolean(user?.userId && ownerId && name && !builtin)
  const { data } = useQuery({
    queryKey: ['skills', 'publisher', user?.userId, namespace, slug, id, ownerId],
    queryFn: ({ signal }) => skillPublisherApi.getProfile(namespace, slug, id, signal),
    enabled: canLoadProfile,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
  })
  if (!name) return null
  const profile = canLoadProfile && data ? getPublisherProfile(data) : undefined

  return (
    <div role="group" aria-label={t('skillDetail.authorLabel', { name })} className={cn('flex min-w-0 text-base text-muted-foreground', className)}>
      <PublisherAvatar key={JSON.stringify([user?.userId, id, ownerId])}
        name={name} avatarUrl={profile?.avatarUrl ?? undefined} builtin={builtin} card={profile} size={24} />
    </div>
  )
}
