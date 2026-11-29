import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { profileApi } from '@/api/client'
import { useAuth } from '@/features/auth/use-auth'
import { Card, CardContent } from '@/shared/ui/card'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'

export function ProfileSettingsPage() {
  const { t } = useTranslation()
  const { user } = useAuth()

  const { data: profileData } = useQuery({
    queryKey: ['profile', user?.userId],
    queryFn: () => profileApi.getProfile(),
    enabled: Boolean(user?.userId),
    staleTime: 0,
  })

  const pendingChanges = profileData?.pendingChanges
  const effectiveDisplayName = profileData?.displayName ?? user?.displayName ?? ''
  const effectiveAvatarUrl = profileData?.avatarUrl ?? user?.avatarUrl ?? null
  const effectiveEmail = profileData?.email ?? user?.email ?? ''

  return (
    <div className="space-y-8 animate-fade-up">
      <DashboardPageHeader title={t('profile.title')} subtitle={t('profile.subtitle')} />
      <Card className="glass-strong">
        <CardContent className="space-y-6 pt-[var(--card-padding)]">
          {/* Avatar (read-only) */}
          {effectiveAvatarUrl ? (
            <div className="flex items-center gap-4">
              <img
                src={effectiveAvatarUrl}
                alt={effectiveDisplayName}
                className="h-16 w-16 rounded-2xl border-2 border-border/60 shadow-card"
              />
            </div>
          ) : null}

          <dl className="space-y-2">
            <dt className="text-sm font-medium">{t('profile.userId')}</dt>
            <dd className="text-sm text-muted-foreground">{user?.userId || '-'}</dd>
          </dl>

          {(['company', 'department', 'employeeNumber', 'jobTitle', 'phone'] as const).map((field) => {
            const value = profileData?.[field]
            return value ? (
              <dl key={field} className="space-y-2">
                <dt className="text-sm font-medium">{t(`profile.${field}`)}</dt>
                <dd className="text-sm text-muted-foreground">{value}</dd>
              </dl>
            ) : null
          })}

          <dl className="max-w-3xl space-y-4">
            {([
              ['displayName', effectiveDisplayName],
              ['email', effectiveEmail],
            ] as const).map(([field, value]) => (
              <div key={field} className="space-y-2">
                <dt className="text-sm font-medium">{t(`profile.${field}`)}</dt>
                <dd className="text-sm text-muted-foreground">{value || '-'}</dd>
              </div>
            ))}
          </dl>

          {/* Review status banner */}
          {pendingChanges?.status === 'PENDING' ? (
            <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-700 dark:text-yellow-400">
              {t('profile.pendingReview', { name: pendingChanges.changes?.displayName })}
            </div>
          ) : null}
          {pendingChanges?.status === 'REJECTED' ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">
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
