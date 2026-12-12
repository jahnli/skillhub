import { useId, useRef, useState } from 'react'
import { UserActivityTime, UserEmploymentOverview } from '@semi-intl/avatar/user-cells'
import '@semi-intl/avatar/styles.css'
import { ChevronDown, ChevronRight, MoreHorizontal, Pencil, Shield } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from '@/features/admin/use-admin-users'
import { AdminUserLastPublished, AdminUserStatistics } from './admin-user-statistics'
import { UserIdentity } from '@/shared/components/user-identity'
import { getUserIdentityProfile } from '@/shared/lib/user-identity-profile'
import { parseServerDateTime } from '@/shared/lib/date-time'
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
  const [statisticsOpen, setStatisticsOpen] = useState(false)
  const statisticsId = useId()
  const statisticsTrigger = useRef<HTMLButtonElement>(null)
  const formatCount = (value?: number) => value == null ? '—' : new Intl.NumberFormat(i18n.language).format(value)
  const closeStatistics = () => { setStatisticsOpen(false); statisticsTrigger.current?.focus() }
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
    <>
    <TableRow className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 p-3 md:table-row md:p-0 [&>td]:max-md:p-0">
      <TableCell className="col-start-1 row-start-1 md:w-[13rem] md:max-w-[13rem] md:sticky md:left-0 md:z-[1] md:bg-card">
        <UserIdentity profile={profile} />
      </TableCell>
      <TableCell className="col-span-2 row-start-3 md:w-[38%]">
        <UserEmploymentOverview
          maxWidth="100%"
          locale={i18n.language}
          department={profile.department}
          jobLevel={user.jobLevel}
          hireDate={user.hireDate}
        />
      </TableCell>
      <TableCell className="col-span-2 row-start-4 whitespace-nowrap tabular-nums md:w-[6rem] md:text-right">
        <div className="flex items-center justify-between gap-2 md:block">
          <span className="text-muted-foreground md:hidden">{t('adminUsers.skillCount')}</span>
          <div>
            <Button ref={statisticsTrigger} variant="link" size="xs" className="px-0 tabular-nums"
              data-analytics-id="admin.user.statistics"
              aria-label={t('adminUsers.stats.view', { username: user.username })}
              aria-expanded={statisticsOpen} aria-controls={statisticsOpen ? statisticsId : undefined}
              onClick={() => setStatisticsOpen(open => !open)}>
              {formatCount(user.skillCount)} / {formatCount(user.statistics?.publishedSkillCount)}
              {statisticsOpen ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
            </Button>
            <div className="text-xs text-muted-foreground">{t('adminUsers.stats.totalPublished')}</div>
          </div>
        </div>
      </TableCell>
      <TableCell className="col-start-1 row-start-5 whitespace-nowrap tabular-nums md:w-[5rem] md:text-right">
        <span className="mr-2 text-muted-foreground md:hidden">{t('adminUsers.receivedLikeCount')}</span>
        {formatCount(user.statistics?.receivedLikeCount)}
      </TableCell>
      <TableCell className="col-start-2 row-start-5 whitespace-nowrap text-right tabular-nums md:w-[7rem]">
        <span className="mr-2 text-muted-foreground md:hidden">{t('adminUsers.downloadCount')}</span>
        {formatCount(user.statistics?.downloadCount)}
      </TableCell>
      <TableCell className="col-span-2 row-start-6 md:w-[12rem]">
        <UserActivityTime
          locale={i18n.language}
          updatedAt={toUnixSeconds(user.updatedAt)}
          createdAt={toUnixSeconds(user.createdAt)}
        />
        <AdminUserLastPublished value={user.statistics?.lastPublishedAt} />
      </TableCell>
      <TableCell className="col-start-1 row-start-2">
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
      <TableCell className="col-start-2 row-start-2 text-right md:text-left">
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
    {statisticsOpen && (
      <TableRow className="block bg-muted/20 md:table-row">
        <TableCell colSpan={9} className="block p-0 md:table-cell">
          <AdminUserStatistics user={user} id={statisticsId} onClose={closeStatistics} />
        </TableCell>
      </TableRow>
    )}
    </>
  )
}
