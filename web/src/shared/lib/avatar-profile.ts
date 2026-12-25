import type { UserAvatarProfile, UserAvatarProfileRole } from '@semi-intl/avatar/avatar'
import type { components } from '@/api/generated/schema'

export type ContactProfile = UserAvatarProfile & Pick<components['schemas']['AdminUserProfileResponse'], 'feishuOpenId'>

// Filter at display time as well, since a cached profile can outlive the viewer's role.
export function avatarProfileForViewer(profile: ContactProfile, viewerRoles?: readonly string[]): ContactProfile {
  if (viewerRoles?.includes('SUPER_ADMIN')) return profile
  return { ...profile, hireDate: undefined, phone: undefined, birthday: undefined }
}

// Application entitlement codes are data; labels/icons/order belong to semi-intl.
const roles: Record<string, UserAvatarProfileRole> = {
  USER: 'user', SKILL_ADMIN: 'reviewer', USER_ADMIN: 'user-admin',
  AUDITOR: 'auditor', SUPER_ADMIN: 'root',
}
export function avatarProfileRoles(values: readonly string[] = []): UserAvatarProfileRole[] {
  return values.flatMap(value => roles[value] ? [roles[value]] : [])
}
