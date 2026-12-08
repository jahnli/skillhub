import type { UserAvatarProfile } from '@semi-intl/avatar/avatar'
import { avatarProfileRoles } from '@/shared/lib/avatar-profile'
import type { AdminUser } from './use-admin-users'

export function getAdminUserProfile(user: AdminUser): UserAvatarProfile {
  const profile = user.profile
  return {
    name: user.username,
    userId: user.userId,
    avatarUrl: user.avatarUrl,
    backgroundUrl: profile?.coverUrl,
    company: profile?.company,
    description: profile?.bio,
    gender: profile?.gender,
    roles: avatarProfileRoles(user.platformRoles),
    department: profile?.departmentPaths?.map(path => path.trim()).filter(Boolean).join('\n') || user.department,
    jobLevel: user.jobLevel,
    hireDate: user.hireDate,
    email: user.email,
    employeeNumber: profile?.employeeNumber,
    jobTitle: profile?.jobTitle,
    jobDescription: profile?.jobDescription,
    phone: profile?.phone,
    birthday: profile?.birthday,
    ethnicity: profile?.ethnicity,
    hometown: profile?.location,
  }
}
