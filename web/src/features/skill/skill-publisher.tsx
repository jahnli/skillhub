import { useQuery, useQueryClient } from '@tanstack/react-query'
import { UserAvatarInline, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import { useTranslation } from 'react-i18next'
import { buildApiUrl, skillPublisherApi } from '@/api/client'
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

function PublisherAvatar({ name, avatarUrl, card, onHoverOpen }: Omit<PublisherProps, 'skill'> & {
  card?: UserAvatarProfile
  onHoverOpen?: () => Promise<void>
}) {
  const { t, i18n } = useTranslation()
  return <UserAvatarInline
    user={{ name, avatarUrl }}
    size={20}
    className="skill-publisher-identity"
    locale={i18n.resolvedLanguage || i18n.language}
    profile={{ ...card, name: card?.name || name, avatarUrl: card?.avatarUrl || avatarUrl }}
    onHoverOpen={onHoverOpen}
    preview={{ container: getPortalContainer(), label: t('skillCard.publisherProfile', { name }) }}
  />
}

function LoadedPublisher({ skill, name, avatarUrl, viewerId, viewerRoles }: PublisherProps & {
  viewerId: string
  viewerRoles: string[]
}) {
  const queryClient = useQueryClient()
  const options = {
    queryKey: ['skill-publisher', viewerId, viewerRoles, skill.namespace, skill.slug, skill.id, skill.ownerId],
    queryFn: ({ signal }: { signal: AbortSignal }) => skillPublisherApi.getProfile(skill.namespace, skill.slug, skill.id, signal),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: false as const,
    meta: { skipGlobalErrorHandler: true },
  }
  const profile = useQuery({ ...options, enabled: false })
  const card = !profile.isError && profile.data ? getPublisherProfile(profile.data) : undefined
  const loadProfile = () => queryClient.fetchQuery(options).then(() => undefined, () => undefined)
  return <PublisherAvatar name={name} avatarUrl={avatarUrl} card={card} onHoverOpen={loadProfile} />
}

export function SkillPublisher(props: PublisherProps) {
  const { user } = useAuth()
  // The directory endpoint requires a session. Anonymous and system identities retain their summary.
  return user && props.skill.ownerId !== 'builtin-skill-publisher'
    ? <LoadedPublisher key={JSON.stringify([user.userId, user.platformRoles, props.skill.namespace, props.skill.slug, props.skill.id, props.skill.ownerId])}
        {...props} viewerId={user.userId} viewerRoles={user.platformRoles} />
    : <PublisherAvatar name={props.name} avatarUrl={props.avatarUrl} />
}
