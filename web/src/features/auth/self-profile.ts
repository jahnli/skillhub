import { useQuery } from '@tanstack/react-query'
import { profileApi } from '@/api/client'
import type { User } from '@/api/types'
import { avatarProfileRoles, type ContactProfile } from '@/shared/lib/avatar-profile'

export function useSelfProfile(userId?: string) {
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: () => profileApi.getProfile(),
    enabled: Boolean(userId),
    staleTime: 0,
  })
}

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

export function getSelfIdentityProfile(user: User | null, details?: Awaited<ReturnType<typeof profileApi.getProfile>>) {
  const directory = details?.casdoorProfile
  const text = (key: string) => {
    const value = directory?.[key]
    return typeof value === 'string' ? value.trim() : undefined
  }
  const openId = text('openId')
  return {
    feishuOpenId: openId && /^ou_[A-Za-z0-9_-]{1,125}$/.test(openId) ? openId : undefined,
    name: details?.displayName?.trim() || user?.displayName?.trim() || user?.userId || '',
    userId: user?.userId ?? '',
    avatarUrl: details?.avatarUrl ?? user?.avatarUrl,
    email: details?.email ?? user?.email,
    roles: avatarProfileRoles(user?.platformRoles),
    company: details?.company,
    department: departmentPaths(directory?.departmentValue).join('\n') || details?.department,
    jobLevel: text('jobLevel'),
    hireDate: text('hireDate'),
    employeeNumber: details?.employeeNumber,
    jobTitle: details?.jobTitle,
    jobDescription: text('jobDescription'),
    phone: details?.phone,
    gender: text('gender'),
    birthday: text('birthday'),
    ethnicity: text('ethnicity'),
    hometown: text('location'),
    description: text('bio'),
    backgroundUrl: text('coverUrl'),
  } satisfies ContactProfile
}
