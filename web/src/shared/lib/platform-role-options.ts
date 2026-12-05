import { ClipboardCheck, Crown, ScanEye, User, UserCog, type LucideIcon } from 'lucide-react'

export const platformRoleOptions: Record<string, { label: string; icon: LucideIcon }> = {
  USER: { label: 'adminUsers.roleUser', icon: User },
  SKILL_ADMIN: { label: 'adminUsers.roleReviewer', icon: ClipboardCheck },
  USER_ADMIN: { label: 'adminUsers.roleUserAdmin', icon: UserCog },
  AUDITOR: { label: 'adminUsers.roleAuditor', icon: ScanEye },
  SUPER_ADMIN: { label: 'adminUsers.roleSuperAdmin', icon: Crown },
}
