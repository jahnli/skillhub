import { CalendarDays, MoreHorizontal, Pencil } from 'lucide-react'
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

export const roleLabels: Record<string, string> = {
  USER: 'adminUsers.roleUser',
  SKILL_ADMIN: 'adminUsers.roleReviewer',
  USER_ADMIN: 'adminUsers.roleUserAdmin',
  AUDITOR: 'adminUsers.roleAuditor',
  SUPER_ADMIN: 'adminUsers.roleSuperAdmin',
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
  const showDate = (value?: string) => (value ? formatLocalDateTime(value, i18n.language) : '—')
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
            roles={user.platformRoles.map((role) => (roleLabels[role] ? t(roleLabels[role]) : role))}
          />
          <div className="min-w-0 md:max-w-48">
            <div className="truncate font-medium" title={user.username}>
              {user.username}
            </div>
            <div className="flex items-center gap-1">
              <span className="truncate font-mono text-xs text-muted-foreground" title={user.userId}>
                {user.userId}
              </span>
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
        <span className="block truncate text-muted-foreground md:max-w-48" title={user.email}>
          {user.email || '—'}
        </span>
      </TableCell>
      <TableCell className="col-span-2 row-start-4">
        <div className="whitespace-pre-wrap [overflow-wrap:anywhere] md:max-w-60">
          {user.department}
        </div>
        {(user.jobLevel || user.hireDate) && (
          <div className="mt-1 flex flex-wrap gap-1.5 text-muted-foreground">
            {user.jobLevel && <span className={chip}>{user.jobLevel}</span>}
            {user.hireDate && (
              <span className={chip} title={t('adminUsers.hireDate')}>
                <CalendarDays size={12} />
                <span className="sr-only">{t('adminUsers.hireDate')} </span>
                {user.hireDate}
              </span>
            )}
          </div>
        )}
      </TableCell>
      <TableCell className="col-span-2 row-start-5 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
        <div className="flex items-center gap-2" title={t('adminUsers.registeredAt')}>
          <span>{t('adminUsers.registeredAt')}</span>
          {showDate(user.createdAt)}
        </div>
        <div className="mt-1 flex items-center gap-2" title={t('adminUsers.updatedAt')}>
          <span>{t('adminUsers.updatedAt')}</span>
          {showDate(user.updatedAt)}
        </div>
      </TableCell>
      <TableCell className="col-start-1 row-start-3">
        <div className="flex flex-wrap gap-1">
          {user.platformRoles.map((role) => (
            <span className={chip} key={role}>
              {roleLabels[role] ? t(roleLabels[role]) : role}
            </span>
          ))}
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
            <Button
              data-analytics-id="admin.user.role.edit"
              size="icon"
              variant="ghost"
              aria-label={t('adminUsers.changeRole')}
              title={t('adminUsers.changeRole')}
              onClick={onEdit}
            >
              <Pencil size={15} />
            </Button>
          )}
          <DropdownMenu>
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
