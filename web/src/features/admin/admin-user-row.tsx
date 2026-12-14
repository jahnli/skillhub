import { UserActivityTime, UserEmploymentOverview } from '@semi-intl/avatar/user-cells'
import '@semi-intl/avatar/styles.css'
import { MoreHorizontal, Pencil, Shield } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from '@/features/admin/use-admin-users'
import { UserIdentity } from '@/shared/components/user-identity'
import { getUserIdentityProfile } from '@/shared/lib/user-identity-profile'
import { parseServerDateTime } from '@/shared/lib/date-time'
import { AdminUserStatistics } from './admin-user-statistics'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'
import { TableCell, TableRow } from '@/shared/ui/table'
import { Tooltip } from '@/shared/ui/tooltip'

import { platformRoleOptions } from '@/shared/lib/platform-role-options'
export { platformRoleOptions } from '@/shared/lib/platform-role-options'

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

function toUnixSeconds(value?: string | null) {
  return value ? parseServerDateTime(value).getTime() / 1000 : null
}

export function AdminUserRow({ user, approving, onApprove, onEdit, onToggle, onReset }: Props) {
  const { t, i18n } = useTranslation()
  const formatCount = (value?: number) => value == null ? '—' : new Intl.NumberFormat(i18n.language).format(value)
  const counts = [
    ['receivedLikeCount', user.statistics?.receivedLikeCount],
    ['downloadCount', user.statistics?.downloadCount],
  ] as const
  const profile = getUserIdentityProfile({ ...user, name: user.username })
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
    <TableRow>
      <TableCell className="w-36 min-w-36 max-w-52 [&>*]:w-max [&>*]:max-w-48 md:sticky md:left-0 md:z-[1] md:bg-card">
        <UserIdentity profile={profile} />
      </TableCell>
      <TableCell className="relative w-36 whitespace-nowrap text-right tabular-nums">
        <AdminUserStatistics user={user} profile={profile} />
      </TableCell>
      {counts.map(([key, value]) => (
        <TableCell key={key} className="min-w-[5rem] whitespace-nowrap text-right tabular-nums">
          {formatCount(value)}
        </TableCell>
      ))}
      <TableCell className="w-[20rem] min-w-[18rem] max-w-[22rem] pl-[calc(var(--table-cell-padding)+1.5rem)]">
        <UserEmploymentOverview
          maxWidth="100%"
          locale={i18n.language}
          department={profile.department}
          jobLevel={user.jobLevel}
          hireDate={user.hireDate}
        />
      </TableCell>
      <TableCell className="w-[12rem] whitespace-nowrap">
        <UserActivityTime
          locale={i18n.language}
          updatedAt={toUnixSeconds(user.updatedAt)}
          createdAt={toUnixSeconds(user.createdAt)}
        />
      </TableCell>
      <TableCell className="w-36 min-w-32">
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
      <TableCell>
        <span
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${statusColor}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-success' : pending ? 'bg-warning' : 'bg-muted-foreground'}`}
          />
          {statusLabels[user.status] ? t(statusLabels[user.status]) : user.status}
        </span>
      </TableCell>
      <TableCell>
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
