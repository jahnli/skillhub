import { buildApiUrl } from '@/api/client'
import type { components } from '@/api/generated/schema'
import { avatarProfileForViewer, avatarProfileRoles, type ContactProfile } from './avatar-profile'

/** Shared mapping for the authenticated directory fields on skill publisher and liker cards. */
export function getSkillDirectoryProfile(
  profile: components['schemas']['SkillPublisherProfileResponse'],
  viewerRoles?: readonly string[],
): ContactProfile {
  const url = profile.avatarUrl?.trim()
  return avatarProfileForViewer({
    name: profile.displayName,
    feishuOpenId: profile.feishuOpenId,
    userId: profile.username,
    avatarUrl: url?.startsWith('/') && !url.startsWith('//') ? buildApiUrl(url) : url || undefined,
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
  }, viewerRoles)
}
