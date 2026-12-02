import { Shield } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from './use-admin-users'

type Field = readonly [label: string, value?: string]

function ProfileFields({ fields }: { fields: Field[] }) {
  const visible = fields.filter(([, value]) => value?.trim())
  if (!visible.length) return null
  return (
    <dl className="grid grid-cols-[5.1rem_minmax(0,1fr)] items-baseline gap-x-2 gap-y-3 text-sm leading-relaxed">
      {visible.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground [overflow-wrap:anywhere]">{label}</dt>
          <dd className="whitespace-pre-line [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function AdminUserProfileDetails({
  user,
  roles,
  avatar,
}: {
  user: AdminUser
  roles: string[]
  avatar: ReactNode
}) {
  const { t } = useTranslation()
  const profile = user.profile
  const gender = profile?.gender?.trim()
  const genderSymbol = ({ male: '♂', female: '♀', 男: '♂', 女: '♀' } as Record<string, string>)[
    gender?.toLowerCase() ?? ''
  ]
  const fields: Field[] = [
    [t('profile.department'), profile?.departmentPaths?.join('\n') || user.department],
    [t('adminUsers.profileJobLevel'), user.jobLevel],
    [t('adminUsers.hireDate'), user.hireDate],
    [t('profile.email'), user.email],
    [t('profile.employeeNumber'), profile?.employeeNumber],
    [t('adminUsers.profileJobTitle'), profile?.jobTitle],
    [t('adminUsers.profileJobDescription'), profile?.jobDescription],
    [t('profile.phone'), profile?.phone],
    [t('adminUsers.profileBirthday'), profile?.birthday],
    [t('profile.casdoor.ethnicity'), profile?.ethnicity],
  ]
  return (
    <>
      <div aria-hidden="true" className="h-[5.5rem] bg-gradient-to-br from-primary to-accent" />
      <div className="px-5 pb-3">
        <header className="relative space-y-1 pb-3.5">
          <div
            aria-hidden="true"
            className="relative -mt-9 mb-2 grid h-[4.5rem] w-[4.5rem] place-items-center overflow-hidden rounded-full bg-secondary text-xl font-semibold text-primary ring-[3px] ring-popover"
          >
            {avatar}
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <strong className="text-lg font-semibold leading-tight [overflow-wrap:anywhere]">
                {user.username}
              </strong>
              {gender && (
                <span title={gender} aria-label={gender} role="img" className="text-sm text-primary">
                  {genderSymbol || gender}
                </span>
              )}
              {roles.length > 0 && (
                <span
                  title={roles.join(', ')}
                  role="img"
                  aria-label={roles.join(', ')}
                  className="inline-flex text-primary"
                >
                  <Shield size={15} aria-hidden="true" />
                </span>
              )}
            </div>
            {profile?.company && (
              <span className="max-w-[46%] shrink-0 text-right text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {profile.company}
              </span>
            )}
          </div>
          <p className="break-all text-sm text-muted-foreground" title={t('profile.userId')}>
            @{user.userId}
          </p>
          {profile?.bio && (
            <p className="whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{profile.bio}</p>
          )}
        </header>
        <div className="border-t border-border pt-3.5">
          <ProfileFields fields={fields} />
        </div>
      </div>
    </>
  )
}
