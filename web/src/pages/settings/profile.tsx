import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { profileApi } from '@/api/client'
import { useAuth } from '@/features/auth/use-auth'
import { Card, CardContent } from '@/shared/ui/card'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'

const casdoorFields = [
  'username', 'jobLevel', 'hireDate', 'jobDescription', 'externalUserId', 'openId',
  'bio', 'gender', 'birthday', 'ethnicity', 'givenName', 'familyName', 'groups', 'education', 'language',
  'title', 'homepage', 'avatarCover', 'signupApplication', 'registerType', 'registerSource', 'id', 'type', 'tag',
] as const

function departmentName(entry: unknown): string {
  if (!entry || typeof entry !== 'object') return ''
  if ('department_name' in entry && typeof entry.department_name === 'string' && entry.department_name.trim()) {
    return entry.department_name.trim()
  }
  return 'name' in entry && typeof entry.name === 'string' ? entry.name.trim() : ''
}

function departmentPaths(value: unknown): string[] {
  const paths = new Set<string>()
  for (const department of Array.isArray(value) ? value : [value]) {
    if (!department || typeof department !== 'object') continue
    const ancestors: string[] = Array.isArray(department.department_path_infos)
      ? department.department_path_infos.map(departmentName).filter(Boolean)
      : []
    const name = departmentName(department)
    if (name && ancestors[ancestors.length - 1] !== name) ancestors.push(name)
    if (ancestors.length) paths.add(ancestors.join(' / '))
  }
  return [...paths]
}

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
  const department = departmentPaths(profileData?.casdoorProfile?.departmentValue).join('\n') || profileData?.department
  const companyEmail = profileData?.casdoorProfile?.companyEmail
  const effectiveEmail = typeof companyEmail === 'string' && companyEmail.trim()
    ? companyEmail.trim()
    : profileData?.email ?? user?.email ?? ''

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
            const value = field === 'department' ? department : profileData?.[field]
            return value ? (
              <dl key={field} className="space-y-2">
                <dt className="text-sm font-medium">{t(`profile.${field}`)}</dt>
                <dd className="whitespace-pre-line break-words text-sm text-muted-foreground">{value}</dd>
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

          {casdoorFields.map((field) => {
            const value = profileData?.casdoorProfile?.[field]
            if (value == null) return null
            const label = t(`profile.casdoor.${field}`)
            const text = Array.isArray(value) ? value.join(', ') : value
            return typeof text === 'string' && text ? (
              <dl key={field} className="space-y-2">
                <dt className="text-sm font-medium">{label}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{text}</dd>
              </dl>
            ) : null
          })}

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
