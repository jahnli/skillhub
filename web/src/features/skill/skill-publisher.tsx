import { UserAvatar, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import { useTranslation } from 'react-i18next'
import { buildApiUrl } from '@/api/client'
import type { SkillSummary, SkillPublisherProfile } from '@/api/types'
import { useAuth } from '@/features/auth/use-auth'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { avatarProfileRoles } from '@/shared/lib/avatar-profile'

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

function PublisherAvatar({ name, avatarUrl, card, builtin }: Omit<PublisherProps, 'skill'> & {
  card?: UserAvatarProfile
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
        size={20}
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
  const profile = user && props.skill.ownerId !== 'builtin-skill-publisher' ? props.skill.publisherProfile : undefined
  return <PublisherAvatar key={JSON.stringify([user?.userId, props.skill.id, props.skill.ownerId])}
    builtin={props.skill.ownerId === 'builtin-skill-publisher'}
    name={props.name} avatarUrl={props.avatarUrl} card={profile ? getPublisherProfile(profile) : undefined} />
}
