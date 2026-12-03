import { CalendarDays, ClipboardCheck, Crown, History, MoreHorizontal, Pencil, ScanEye, Shield, User, UserCog, UserPlus, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from '@/features/admin/use-admin-users'
import { AdminUserAvatar } from './admin-user-avatar'
import { CopyButton } from '@/shared/components/copy-button'
import { formatLocalDateTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { TableCell, TableRow } from '@/shared/ui/table'
import { Tooltip } from '@/shared/ui/tooltip'

export const platformRoleOptions: Record<string, { label: string; icon: LucideIcon }> = {
  USER: { label: 'adminUsers.roleUser', icon: User },
  SKILL_ADMIN: { label: 'adminUsers.roleReviewer', icon: ClipboardCheck },
  USER_ADMIN: { label: 'adminUsers.roleUserAdmin', icon: UserCog },
  AUDITOR: { label: 'adminUsers.roleAuditor', icon: ScanEye },
  SUPER_ADMIN: { label: 'adminUsers.roleSuperAdmin', icon: Crown },
}

const statusLabels: Record<string, string> = {
  ACTIVE: 'adminUsers.statusActive',
  PENDING: 'adminUsers.statusPending',
  DISABLED: 'adminUsers.statusDisabled',
}

type Props = {
  user: AdminUser
  approving: boolean
  onApprove: () => void
  onEdit: () => void
  onToggle: () => void
  onReset: () => void
}

export function AdminUserRow({ user, approving, onApprove, onEdit, onToggle, onReset }: Props) {
  const { t, i18n } = useTranslation()
  const pending = user.status === 'PENDING'
  const active = user.status === 'ACTIVE'
  const statusColor = pending
    ? 'bg-warning/15 text-foreground'
    : active
      ? 'bg-success/15 text-foreground'
      : 'bg-secondary text-muted-foreground'
  const chip =
    'inline-flex max-w-full items-center gap-1 rounded-md border border-border/60 px-1.5 py-0.5 text-xs'
  return (
    <TableRow className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 p-3 md:table-row md:p-0 [&>td]:max-md:p-0">
      <TableCell className="col-start-1 row-start-1 md:sticky md:left-0 md:z-[1] md:bg-card">
        <div className="flex items-center gap-2.5">
          <AdminUserAvatar
            user={user}
            roles={user.platformRoles.map((role) => (platformRoleOptions[role] ? t(platformRoleOptions[role].label) : role))}
          />
          <div className="min-w-0 md:max-w-48">
            <Tooltip text={user.username} onlyWhenTruncated>
              <div className="truncate font-medium" tabIndex={0}>
                {user.username}
              </div>
            </Tooltip>
            <div className="flex items-center gap-1">
              <Tooltip text={user.userId} onlyWhenTruncated>
                <span className="truncate font-mono text-xs text-muted-foreground" tabIndex={0}>
                  {user.userId}
                </span>
              </Tooltip>
              <CopyButton
                analyticsId="admin.user.identifier.copy"
                text={user.userId}
                ariaLabel={t('adminUsers.copyUserId', { username: user.username })}
                className="h-6 shrink-0 border-0 bg-transparent px-1 text-xs text-muted-foreground shadow-none"
              />
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="col-span-2 row-start-2">
        <Tooltip text={user.email || '—'} onlyWhenTruncated>
          <span className="block truncate text-muted-foreground md:max-w-48" tabIndex={0}>
            {user.email || '—'}
          </span>
        </Tooltip>
      </TableCell>
      <TableCell className="col-span-2 row-start-4">
        <div className="whitespace-pre-wrap [overflow-wrap:anywhere] md:max-w-60">
          {user.department}
        </div>
        {(user.jobLevel || user.hireDate) && (
          <div className="mt-1 flex flex-wrap gap-1.5 text-muted-foreground">
            {user.jobLevel && <span className={chip}>{user.jobLevel}</span>}
            {user.hireDate && (
              <Tooltip text={t('adminUsers.hireDate')}>
                <span className={chip} tabIndex={0}>
                  <CalendarDays size={12} />
                  <span className="sr-only">{t('adminUsers.hireDate')} </span>
                  {user.hireDate}
                </span>
              </Tooltip>
            )}
          </div>
        )}
      </TableCell>
      <TableCell className="col-span-2 row-start-5 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
        <div className="grid gap-1">
          {[
            { label: t('adminUsers.registeredAt'), value: user.createdAt, Icon: UserPlus },
            { label: t('adminUsers.updatedAt'), value: user.updatedAt, Icon: History },
          ].map(({ label, value, Icon }) => (
            <Tooltip key={label} text={label}>
              <span className="inline-flex w-fit cursor-help items-center gap-2" tabIndex={0}>
                <Icon size={16} aria-hidden="true" />
                <span className="sr-only">{label} </span>
                {value ? <time dateTime={value}>{formatLocalDateTime(value, i18n.language)}</time> : '—'}
              </span>
            </Tooltip>
          ))}
        </div>
      </TableCell>
      <TableCell className="col-start-1 row-start-3">
        <div className="flex flex-wrap gap-1">
          {user.platformRoles.map((role) => {
            const option = platformRoleOptions[role]
            const Icon = option?.icon ?? Shield
            return (
              <span className={chip} key={role}>
                <Icon size={13} className="shrink-0" aria-hidden="true" />
                {option ? t(option.label) : role}
              </span>
            )
          })}
        </div>
      </TableCell>
      <TableCell className="col-start-2 row-start-3 text-right md:text-left">
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${statusColor}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-success' : pending ? 'bg-warning' : 'bg-muted-foreground'}`}
          />
          {statusLabels[user.status] ? t(statusLabels[user.status]) : user.status}
        </span>
      </TableCell>
      <TableCell className="col-start-2 row-start-1">
        <div className="flex items-center justify-end gap-1">
          {pending ? (
            <Button
              data-analytics-id="admin.user.approve"
              size="xs"
              variant="soft"
              disabled={approving}
              onClick={onApprove}
            >
              {t('adminUsers.approveUser')}
            </Button>
          ) : (
            <Tooltip text={t('adminUsers.changeRole')}>
              <Button
                data-analytics-id="admin.user.role.edit"
                size="icon"
                variant="ghost"
                aria-label={t('adminUsers.changeRole')}
                onClick={onEdit}
              >
                <Pencil size={15} />
              </Button>
            </Tooltip>
          )}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                data-analytics-id="admin.user.more"
                size="icon"
                variant="ghost"
                aria-label={t('adminUsers.more', { username: user.username })}
              >
                <MoreHorizontal size={17} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {pending && (
                <DropdownMenuItem data-analytics-id="admin.user.role.edit" onSelect={onEdit}>
                  {t('adminUsers.changeRole')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem data-analytics-id="admin.user.password.reset" onSelect={onReset}>
                {t('adminUsers.resetPassword')}
              </DropdownMenuItem>
              <DropdownMenuItem
                data-analytics-id={active ? 'admin.user.disable' : 'admin.user.enable'}
                className={active ? 'text-destructive' : undefined}
                onSelect={onToggle}
              >
                {t(active ? 'adminUsers.disable' : 'adminUsers.enable')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  )
}
