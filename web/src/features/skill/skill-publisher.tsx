import { useQuery, useQueryClient } from '@tanstack/react-query'
import { UserAvatarInline, type UserAvatarHoverCard } from '@semi-intl/avatar/avatar'
import { createLucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { buildApiUrl, skillPublisherApi } from '@/api/client'
import type { SkillSummary, SkillPublisherProfile } from '@/api/types'
import { useAuth } from '@/features/auth/use-auth'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { platformRoleOptions } from '@/shared/lib/platform-role-options'
import { Tooltip, TooltipProvider } from '@/shared/ui/tooltip'

type PublisherProps = {
  skill: SkillSummary
  name: string
  avatarUrl?: string
}

// These Lucide glyphs are not exported by Asset's installed Lucide version.
const Mars = createLucideIcon('Mars', [
  ['path', { d: 'M16 3h5v5', key: 'arrow' }],
  ['path', { d: 'm21 3-6.75 6.75', key: 'stem' }],
  ['circle', { cx: '10', cy: '14', r: '7', key: 'circle' }],
])
const Venus = createLucideIcon('Venus', [
  ['path', { d: 'M12 15v7m-3-3h6', key: 'stem' }],
  ['circle', { cx: '12', cy: '8', r: '7', key: 'circle' }],
])

function imageUrl(value?: string) {
  const url = value?.trim()
  return url?.startsWith('/') && !url.startsWith('//') ? buildApiUrl(url) : url || undefined
}

export function getPublisherHoverCard(profile: SkillPublisherProfile, t: TFunction): UserAvatarHoverCard {
  const department = profile.departmentPaths?.map(value => value.trim()).filter(Boolean).join('\n') || profile.department
  const entries = [
    ['department', 'profile.department', department],
    ['employeeNumber', 'profile.employeeNumber', profile.employeeNumber],
    ['jobTitle', 'profile.jobTitle', profile.jobTitle],
    ['jobLevel', 'profile.casdoor.jobLevel', profile.jobLevel],
    ['hireDate', 'profile.casdoor.hireDate', profile.hireDate],
    ['jobDescription', 'profile.casdoor.jobDescription', profile.jobDescription],
    ['email', 'profile.email', profile.email],
    ['phone', 'profile.phone', profile.phone],
    ['birthday', 'profile.casdoor.birthday', profile.birthday],
    ['ethnicity', 'profile.casdoor.ethnicity', profile.ethnicity],
  ] as const
  const gender = profile.gender?.trim().toLowerCase()
  const female = gender === 'female' || gender === '女' || gender === '2'
  const male = gender === 'male' || gender === '男' || gender === '1'
  const GenderIcon = female ? Venus : Mars
  const genderLabel = female ? t('profile.casdoor.genderFemale') : male ? t('profile.casdoor.genderMale') : profile.gender?.trim()
  const badges = []
  if (genderLabel) badges.push(
    <Tooltip key="gender" text={genderLabel}>
      <span tabIndex={0} aria-label={genderLabel} className="inline-flex shrink-0">
        {female || male ? <GenderIcon size={14} aria-hidden="true" className={female ? 'text-pink-500' : 'text-sky-500'} /> : genderLabel}
      </span>
    </Tooltip>,
  )
  for (const role of [...new Set(profile.platformRoles ?? [])].sort()) {
    const config = platformRoleOptions[role]
    if (!config) continue
    const Icon = config.icon
    const label = t(config.label)
    badges.push(<Tooltip key={role} text={label}>
      <span tabIndex={0} aria-label={label} className="inline-flex shrink-0 text-primary">
        <Icon size={14} aria-hidden="true" />
      </span>
    </Tooltip>)
  }
  return {
    name: profile.displayName?.trim(),
    userId: profile.username?.trim(),
    avatarUrl: imageUrl(profile.avatarUrl),
    company: profile.company?.trim(),
    description: profile.bio?.trim(),
    badges,
    fields: entries.map(([key, label, value]) => ({ key, label: t(label), value })),
  }
}

function PublisherAvatar({ name, avatarUrl, card, onHoverOpen }: Omit<PublisherProps, 'skill'> & {
  card?: UserAvatarHoverCard
  onHoverOpen?: () => Promise<void>
}) {
  const { t } = useTranslation()
  return <TooltipProvider><UserAvatarInline
    user={{ name, avatarUrl }}
    size={20}
    className="skill-publisher-identity"
    hoverCard={{ ...card, name: card?.name || name, avatarUrl: card?.avatarUrl || avatarUrl }}
    hoverClassName="skill-publisher-profile"
    onHoverOpen={onHoverOpen}
    preview={{ container: getPortalContainer(), label: t('skillCard.publisherProfile', { name }) }}
  /></TooltipProvider>
}

function LoadedPublisher({ skill, name, avatarUrl, viewerId, viewerRoles }: PublisherProps & {
  viewerId: string
  viewerRoles: string[]
}) {
  const { t } = useTranslation()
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
  const card = !profile.isError && profile.data ? getPublisherHoverCard(profile.data, t) : undefined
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
