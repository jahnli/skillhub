import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { AvatarCard3D } from '@semi-intl/avatar'
import { UserEmploymentOverview } from '@semi-intl/avatar/user-cells'
import '@semi-intl/avatar/styles.css'
import { Link } from '@tanstack/react-router'
import {
  ArrowUpRight, Briefcase, Building2, Cake, CalendarDays, Contact, FileText, Heart,
  Languages, Layers, Link2, Mail, MapPin, Network, Package, Phone, Star, UserCircle2,
  UserRound, UsersRound, UserSquare2, type LucideIcon,
} from 'lucide-react'
import { useMySkills, useMyStarsPage, useMySubscriptionsPage } from '@/shared/hooks/use-user-queries'
import { useTranslation } from 'react-i18next'
import { getSelfIdentityProfile, useSelfProfile } from '@/features/auth/self-profile'
import { useAuth } from '@/features/auth/use-auth'
import { Card } from '@/shared/ui/card'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'
import { cn } from '@/shared/lib/utils'

type ProfileField = [label: string, value: string | null | undefined, icon: LucideIcon]

function hasValue(field: ProfileField): field is [string, string, LucideIcon] {
  return typeof field[1] === 'string' && Boolean(field[1].trim())
}

function FieldLabel({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  const { t } = useTranslation()
  return (
    <dt className="flex items-start gap-2 text-xs text-[hsl(var(--text-secondary))]">
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-primary" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{t(label)}</span>
    </dt>
  )
}

function ProfileFields({ fields, personal = false }: { fields: ProfileField[]; personal?: boolean }) {
  const visible = fields.filter(hasValue)
  if (!visible.length) return null

  return (
    <dl className={cn('grid gap-x-5 gap-y-4', personal
      ? 'grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]'
      : 'sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]')}>
      {visible.map(([label, value, Icon]) => (
        <div key={label} className="min-w-0">
          <FieldLabel icon={Icon} label={label} />
          <dd className="mt-1.5 whitespace-pre-line pl-6 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function isProfileLink(text: string) {
  if (!/^https?:\/\/[^\s]+$/i.test(text)) return false
  try {
    const url = new URL(text)
    return !url.username && !url.password
  } catch {
    return false
  }
}

function ProfileBio({ text }: { text: string }) {
  if (isProfileLink(text)) {
    return (
      <a href={text} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 rounded-sm text-sm text-primary hover:underline focus-visible:outline-primary">
        <Link2 size={16} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0">{text}</span>
      </a>
    )
  }
  return <p className="whitespace-pre-line text-sm leading-relaxed text-[hsl(var(--text-secondary))]">{text}</p>
}

function DepartmentPaths({ children }: { children: string }) {
  return <span className="whitespace-pre-line text-sm [overflow-wrap:anywhere]">{children}</span>
}

function ProfileActivity() {
  const { t, i18n } = useTranslation()
  const page = { page: 0, size: 1 }
  const skills = useMySkills(page)
  const stars = useMyStarsPage(page)
  const subscriptions = useMySubscriptionsPage(page)
  const entries = [
    { label: 'sidebar.mySkills', to: '/dashboard/skills', query: skills, Icon: Package, tone: 'bg-primary/10 text-primary' },
    { label: 'sidebar.stars', to: '/dashboard/stars', query: stars, Icon: Star, tone: 'bg-warning/10 text-warning' },
    { label: 'sidebar.subscriptions', to: '/dashboard/subscriptions', query: subscriptions, Icon: Heart, tone: 'bg-destructive/10 text-destructive' },
  ] as const

  return (
    <Card className="grid grid-cols-3 divide-x divide-border/70 py-3">
      {entries.map(({ label, to, query, Icon, tone }) => (
        <div key={to} className="min-w-0 px-1 sm:px-3">
          <Link to={to} className="group flex h-full flex-col items-center gap-2 rounded-md px-1 py-2 hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary xl:flex-row xl:gap-3 xl:px-3">
            <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg xl:size-11', tone)}>
              <Icon size={21} strokeWidth={1.8} fill="currentColor" fillOpacity={0.16} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center [overflow-wrap:anywhere] xl:items-start xl:text-left">
              <span className="text-xs text-[hsl(var(--text-secondary))]">{t(label)}</span>
              <span className="mt-auto text-2xl font-semibold leading-7 tabular-nums">
                {query.data?.total?.toLocaleString(i18n.language) ?? '—'}
              </span>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" className="hidden shrink-0 text-foreground/45 group-hover:text-primary xl:block" />
          </Link>
        </div>
      ))}
    </Card>
  )
}

export function ProfileSettingsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()

  const { data: profileData, isLoading, isError } = useSelfProfile(user?.userId)
  const pendingChanges = profileData?.pendingChanges
  const profile = getSelfIdentityProfile(user, profileData)
  const department = profile.department?.trim()
  const gender = profile.gender?.toLowerCase()
  let genderLabel = profile.gender
  if (gender === 'male' || gender === '男' || gender === '1') genderLabel = t('profile.casdoor.genderMale')
  if (gender === 'female' || gender === '女' || gender === '2') genderLabel = t('profile.casdoor.genderFemale')
  const personalFields: ProfileField[] = [
    ['profile.casdoor.gender', genderLabel, UserCircle2],
    ['profile.casdoor.birthday', profile.birthday, Cake],
    ['profile.casdoor.ethnicity', profile.ethnicity, UsersRound],
    ['profile.casdoor.location', profile.hometown, MapPin],
    ['profile.preferredLanguage', profileData?.preferredLanguage, Languages],
  ]
  const workFields: ProfileField[] = [
    ['profile.company', profile.company, Building2],
    ['profile.employeeNumber', profile.employeeNumber, Contact],
    ['profile.jobTitle', profile.jobTitle, UserSquare2],
  ]
  if (!department) {
    // The shared overview would render a dash for a missing department.
    workFields.push(
      ['profile.casdoor.jobLevel', profile.jobLevel, Layers],
      ['profile.casdoor.hireDate', profile.hireDate, CalendarDays],
    )
  }
  const contacts = [
    { label: 'profile.email', value: profile.email?.trim(), Icon: Mail },
    { label: 'profile.phone', value: profile.phone?.trim(), Icon: Phone },
  ].filter(contact => contact.value)
  const hasWork = Boolean(department) || workFields.some(hasValue) || Boolean(profile.jobDescription)
  const hasPersonal = personalFields.some(hasValue)

  return (
    <div className="max-w-[1440px] space-y-5">
      <DashboardPageHeader title={t('profile.title')} />
      <div className="grid items-start gap-5 md:grid-cols-[minmax(16rem,30%)_minmax(0,1fr)] xl:gap-6">
        <Card className="overflow-hidden sm:grid sm:grid-cols-2 md:block">
          <div className="flex min-w-0 justify-center overflow-hidden">
            {user && (
              <AvatarCard3D
                user={{ name: profile.name, userId: user.userId, avatarUrl: profile.avatarUrl, role: profile.jobTitle ?? undefined }}
                className="max-w-80"
                height={310}
                strapColor="#2979ff"
                cardColor="#f8fafc"
                finish="matte"
              />
            )}
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-5 p-[var(--card-padding)] [overflow-wrap:anywhere]">
            <header className="space-y-3 text-center">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">{profile.name}</h2>
                {user && profile.name !== user.userId && <p className="mt-1 text-sm text-[hsl(var(--text-secondary))]">@{user.userId}</p>}
              </div>
              {profile.description && <ProfileBio text={profile.description} />}
            </header>
            {contacts.length > 0 && (
              <dl className="space-y-4 border-t border-border/70 pt-5">
                {contacts.map(({ label, value, Icon }) => (
                  <div key={label} className="space-y-1">
                    <FieldLabel icon={Icon} label={label} />
                    <dd className="pl-6 text-sm font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </Card>
        <div className="min-w-0 space-y-5">
          {user && <ProfileActivity />}
          {isLoading && <LoadingIndicator label={t('common.loading')} />}
          {isError && <p role="alert" className="text-sm text-destructive">{t('profile.loadError')}</p>}
          {!isLoading && !isError && !hasPersonal && !hasWork && !contacts.length && (
            <p className="text-sm text-[hsl(var(--text-secondary))]">{t('profile.noDetails')}</p>
          )}
          {hasPersonal && (
            <Card className="space-y-5 p-[var(--card-padding)]">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <UserRound size={19} aria-hidden="true" className="text-primary" />{t('profile.personalDetails')}
              </h2>
              <ProfileFields fields={personalFields} personal />
            </Card>
          )}
          {hasWork && (
            <Card className="space-y-5 p-[var(--card-padding)] [overflow-wrap:anywhere]">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Briefcase size={19} aria-hidden="true" className="text-primary" />{t('profile.workDetails')}
              </h2>
              <ProfileFields fields={workFields} />
              {department && (
                <dl className="space-y-1.5 border-t border-border/70 pt-4">
                  <FieldLabel icon={Network} label="profile.department" />
                  <dd className="pl-6">
                    <UserEmploymentOverview
                      maxWidth="100%"
                      departmentText={DepartmentPaths}
                      department={department}
                      jobLevel={profile.jobLevel}
                      hireDate={profile.hireDate}
                      locale={i18n.resolvedLanguage || i18n.language}
                    />
                  </dd>
                </dl>
              )}
              {profile.jobDescription && (
                <dl className="space-y-1.5 border-t border-border/70 pt-4">
                  <FieldLabel icon={FileText} label="profile.casdoor.jobDescription" />
                  <dd className="whitespace-pre-line pl-6 text-sm leading-relaxed">{profile.jobDescription}</dd>
                </dl>
              )}
            </Card>
          )}
          {/* Review status banner */}
          {pendingChanges?.status === 'PENDING' ? (
            <div className="[overflow-wrap:anywhere] rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              {t('profile.pendingReview', { name: pendingChanges.changes?.displayName })}
            </div>
          ) : null}
          {pendingChanges?.status === 'REJECTED' ? (
            <div className="[overflow-wrap:anywhere] rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <p>{t('profile.rejected')}</p>
              {pendingChanges.reviewComment ? (
                <p className="mt-1 text-xs opacity-80">{t('profile.rejectedReason', { reason: pendingChanges.reviewComment })}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
