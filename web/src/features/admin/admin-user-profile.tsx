import type { UserAvatarHoverCard } from '@semi-intl/avatar/avatar'
import type { TFunction } from 'i18next'
import { Shield } from 'lucide-react'
import type { AdminUser } from './use-admin-users'

export function getAdminUserHoverCard(user: AdminUser, roles: string[], t: TFunction): UserAvatarHoverCard {
  const profile = user.profile
  const department = profile?.departmentPaths?.map(path => path.trim()).filter(Boolean).join('\n') || user.department
  const details = [
    ['department', t('profile.department'), department],
    ['jobLevel', t('adminUsers.profileJobLevel'), user.jobLevel],
    ['hireDate', t('adminUsers.hireDate'), user.hireDate],
    ['email', t('profile.email'), user.email],
    ['employeeNumber', t('profile.employeeNumber'), profile?.employeeNumber],
    ['jobTitle', t('adminUsers.profileJobTitle'), profile?.jobTitle],
    ['jobDescription', t('adminUsers.profileJobDescription'), profile?.jobDescription],
    ['phone', t('profile.phone'), profile?.phone],
    ['birthday', t('adminUsers.profileBirthday'), profile?.birthday],
    ['ethnicity', t('profile.casdoor.ethnicity'), profile?.ethnicity],
  ] as const
  const fields = details.map(([key, label, value]) => ({ key, label, value }))
  const name = user.username.trim()
  const userId = user.userId.trim()
  const avatarUrl = user.avatarUrl?.trim()
  const company = profile?.company?.trim()
  const description = profile?.bio?.trim()
  const gender = profile?.gender?.trim()
  const genderSymbols: Record<string, string> = { male: '♂', female: '♀', 男: '♂', 女: '♀' }
  const roleLabel = roles.map(role => role.trim()).filter(Boolean).join(', ')
  const badges = []
  if (gender) {
    badges.push(
      <span key="gender" role="img" title={gender} aria-label={gender} className="text-primary">
        {genderSymbols[gender.toLowerCase()] ?? gender}
      </span>,
    )
  }
  if (roleLabel) {
    badges.push(
      <span key="roles" role="img" title={roleLabel} aria-label={roleLabel} className="text-primary">
        <Shield size={15} aria-hidden="true" />
      </span>,
    )
  }
  return {
    ...(name && { name }),
    ...(userId && { userId }),
    ...(avatarUrl && { avatarUrl }),
    ...(company && { company }),
    ...(description && { description }),
    ...(badges.length > 0 && { badges }),
    fields,
  }
}
