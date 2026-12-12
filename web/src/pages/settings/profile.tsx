import { UserSummary } from '@/shared/components/user-summary'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { AvatarCard3D } from '@semi-intl/avatar'
import { UserEmploymentOverview } from '@semi-intl/avatar/user-cells'
import '@semi-intl/avatar/styles.css'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Heart, Package, Star } from 'lucide-react'
import { useMySkills, useMyStarsPage, useMySubscriptionsPage } from '@/shared/hooks/use-user-queries'
import { useTranslation } from 'react-i18next'
import { getSelfIdentityProfile, useSelfProfile } from '@/features/auth/self-profile'
import { useAuth } from '@/features/auth/use-auth'
import { Card, CardContent } from '@/shared/ui/card'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'

function ProfileActivity() {
  const { t, i18n } = useTranslation()
  const page = { page: 0, size: 1 }
  const skills = useMySkills(page)
  const stars = useMyStarsPage(page)
  const subscriptions = useMySubscriptionsPage(page)
  const entries = [
    { label: 'sidebar.mySkills', to: '/dashboard/skills', query: skills, Icon: Package },
    { label: 'sidebar.stars', to: '/dashboard/stars', query: stars, Icon: Star },
    { label: 'sidebar.subscriptions', to: '/dashboard/subscriptions', query: subscriptions, Icon: Heart },
  ] as const

  return (
    <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
      {entries.map(({ label, to, query, Icon }) => (
        <Link key={to} to={to} className="group min-w-0 rounded-md p-2 hover:bg-secondary focus-visible:outline-primary">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon size={15} aria-hidden="true" className="shrink-0 text-primary" />{t(label)}
          </span>
          <span className="mt-2 flex items-center gap-2 text-2xl font-semibold tabular-nums">
            {query.data?.total?.toLocaleString(i18n.language) ?? '—'}
            <ArrowUpRight size={14} aria-hidden="true" className="text-muted-foreground group-hover:text-primary" />
          </span>
        </Link>
      ))}
    </div>
  )
}

export function ProfileSettingsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()

  const { data: profileData, isLoading, isError } = useSelfProfile(user?.userId)
  const pendingChanges = profileData?.pendingChanges
  const profile = getSelfIdentityProfile(user, profileData)
  const hasEmployment = [profile.department, profile.jobLevel, profile.hireDate].some(value => value?.trim())
  const fields = [
    ['profile.company', profile.company],
    ['profile.casdoor.location', profile.hometown],
    ['profile.jobTitle', profile.jobTitle],
    ['profile.employeeNumber', profile.employeeNumber],
    ['profile.email', profile.email],
    ['profile.phone', profile.phone],
  ].filter((entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1].trim()))

  return (
    <div className="space-y-5">
      <DashboardPageHeader title={t('profile.title')} />
      <Card className="grid overflow-hidden bg-gradient-to-bl from-card via-card to-blue-50/60 dark:to-blue-950/20 md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-80">
          {user && (
            <AvatarCard3D
              user={{ name: profile.name, userId: user.userId, avatarUrl: profile.avatarUrl, role: profileData?.jobTitle ?? undefined }}
              height={340}
              strapColor="#2979ff"
              cardColor="#f8fafc"
              finish="matte"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-6 p-5 sm:p-8">
          <header className="space-y-1 [overflow-wrap:anywhere]">
            <UserSummary name={profile.name} account={user?.userId} avatarUrl={profile.avatarUrl} />
            {profile.description?.trim() && (
              <p className="whitespace-pre-line pt-2 text-sm">{profile.description}</p>
            )}
          </header>
          {user && <ProfileActivity />}
        </div>
      </Card>
      <Card>
        <CardContent className="space-y-4 pt-[var(--card-padding)]">
          <h2 className="text-lg font-semibold">{t('profile.workDetails')}</h2>
          {hasEmployment && (
            <UserEmploymentOverview
              department={profile.department}
              jobLevel={profile.jobLevel}
              hireDate={profile.hireDate}
              locale={i18n.resolvedLanguage || i18n.language}
            />
          )}
          {fields.length > 0 && (
            <dl className="grid gap-x-8 sm:grid-cols-2">
              {fields.map(([label, value]) => (
                <div key={label} className="min-w-0 border-t border-border/60 py-3">
                  <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                  <dd className="mt-1 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {isLoading && <p className="text-sm text-muted-foreground"><LoadingIndicator label={t('common.loading')} /></p>}
          {isError && <p role="alert" className="text-sm text-muted-foreground">{t('profile.loadError')}</p>}
          {!isLoading && !isError && !hasEmployment && fields.length === 0 && (
            <p className="text-sm text-muted-foreground">{t('profile.noDetails')}</p>
          )}
          {/* Review status banner */}
          {pendingChanges?.status === 'PENDING' ? (
            <div className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              {t('profile.pendingReview', { name: pendingChanges.changes?.displayName })}
            </div>
          ) : null}
          {pendingChanges?.status === 'REJECTED' ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <p>{t('profile.rejected')}</p>
              {pendingChanges.reviewComment ? (
                <p className="mt-1 text-xs opacity-80">{t('profile.rejectedReason', { reason: pendingChanges.reviewComment })}</p>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
