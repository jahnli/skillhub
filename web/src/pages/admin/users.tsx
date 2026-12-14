import { Tooltip, TooltipProvider } from '@/shared/ui/tooltip'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Search } from 'lucide-react'
import { cn } from '@/shared/lib/utils'
import { Pagination } from '@/shared/components/pagination'
import { AdminUserRow, platformRoleOptions } from '@/features/admin/admin-user-row'
import { Card } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Button } from '@/shared/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/shared/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'
import {
  useAdminUsers,
  useApproveUser,
  useDisableUser,
  useEnableUser,
  useTriggerUserPasswordReset,
  useUpdateUserRole,
} from '@/features/admin/use-admin-users'
import type { AdminUser } from '@/features/admin/use-admin-users'

const PAGE_SIZE = 10

/**
 * Admin user management page that combines search, status filtering, approval,
 * activation control, and role changes in one route-level container.
 */
export function AdminUsersPage() {
  const { t } = useTranslation()
  const tableRef = useRef<HTMLTableElement>(null)
  const roleOptions = Object.entries(platformRoleOptions).map(([value, option]) => ({ value, label: t(option.label) }))
  const [actionError, setActionError] = useState(false)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(0)
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [roleDialogOpen, setRoleDialogOpen] = useState(false)
  const [newRole, setNewRole] = useState('')
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [actionType, setActionType] = useState<'ban' | 'unban' | 'reset'>('ban')

  const { data, isLoading, isError, refetch } = useAdminUsers({
    search,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
    page,
    size: PAGE_SIZE,
  })

  const updateRoleMutation = useUpdateUserRole()
  const approveUserMutation = useApproveUser()
  const disableUserMutation = useDisableUser()
  const enableUserMutation = useEnableUser()
  const triggerPasswordResetMutation = useTriggerUserPasswordReset()

  useEffect(() => {
    const term = searchInput.trim()
    if (term === search) return
    const timer = setTimeout(() => {
      setSearch(term)
      setPage(0)
    }, 500)
    return () => clearTimeout(timer)
  }, [searchInput, search])

  const totalPages = Math.ceil((data?.total ?? 0) / PAGE_SIZE)
  useEffect(() => {
    // Return each page/filter result to its first row, including cached pages.
    if (tableRef.current?.parentElement) tableRef.current.parentElement.scrollTop = 0
  }, [page, search, statusFilter, roleFilter])

  useEffect(() => {
    if (data && page > 0 && page >= totalPages) setPage(Math.max(0, totalPages - 1))
  }, [data, page, totalPages])

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setStatusFilter('')
    setRoleFilter('')
    setPage(0)
  }

  const handleChangeRole = (user: AdminUser) => {
    setActionError(false)
    setSelectedUser(user)
    // The current backend model effectively treats the first platform role as
    // the primary editable role in this screen.
    setNewRole(user.platformRoles[0] || 'USER')
    setRoleDialogOpen(true)
  }

  const handleToggleStatus = (user: AdminUser, action: 'ban' | 'unban') => {
    setActionError(false)
    setSelectedUser(user)
    setActionType(action)
    setConfirmDialogOpen(true)
  }

  const handleTriggerPasswordReset = (user: AdminUser) => {
    setActionError(false)
    setSelectedUser(user)
    setActionType('reset')
    setConfirmDialogOpen(true)
  }

  const confirmRoleChange = async () => {
    if (!selectedUser || !newRole || newRole === (selectedUser.platformRoles[0] || 'USER')) return
    try {
      await updateRoleMutation.mutateAsync({ userId: selectedUser.userId, role: newRole })
      setRoleDialogOpen(false)
      setSelectedUser(null)
    } catch {
      setActionError(true)
      console.error('Failed to update user role')
    }
  }

  const confirmUserAction = async () => {
    if (!selectedUser) return
    try {
      if (actionType === 'ban') {
        await disableUserMutation.mutateAsync(selectedUser.userId)
      } else if (actionType === 'unban') {
        await enableUserMutation.mutateAsync(selectedUser.userId)
      } else {
        await triggerPasswordResetMutation.mutateAsync(selectedUser.userId)
      }
      setConfirmDialogOpen(false)
      setSelectedUser(null)
    } catch {
      setActionError(true)
      console.error('Failed to apply user action')
    }
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3" data-density="compact">
      <h1 className="shrink-0 text-lg font-semibold tracking-tight">{t('adminUsers.title')}</h1>
      <form
        data-analytics-id="admin.user.search"
        className="flex shrink-0 flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch(searchInput.trim())
          setPage(0)
        }}
      >
        <div className="relative w-full sm:w-72">
          <Search
            aria-hidden="true"
            size={15}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t('adminUsers.searchLabel')}
            placeholder={t('adminUsers.searchPlaceholder')}
            className="pl-8"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <Select
          value={statusFilter || 'all'}
          onValueChange={(value) => {
            setStatusFilter(value === 'all' ? '' : value)
            setPage(0)
          }}
        >
          <SelectTrigger
            data-analytics-id="admin.user.status.interact"
            aria-label={t('adminUsers.filterLabel')}
            className="w-auto min-w-24 gap-2"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem data-analytics-id="admin.user.status.filter" value="all">
              {t('adminUsers.allStatuses')}
            </SelectItem>
            <SelectItem data-analytics-id="admin.user.status.filter" value="ACTIVE">
              {t('adminUsers.filterActive')}
            </SelectItem>
            <SelectItem data-analytics-id="admin.user.status.filter" value="PENDING">
              {t('adminUsers.filterPending')}
            </SelectItem>
            <SelectItem data-analytics-id="admin.user.status.filter" value="DISABLED">
              {t('adminUsers.filterDisabled')}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={roleFilter || 'all'}
          onValueChange={(value) => {
            setRoleFilter(value === 'all' ? '' : value)
            setPage(0)
          }}
        >
          <SelectTrigger
            data-analytics-id="admin.user.role.interact"
            aria-label={t('adminUsers.roleFilterLabel')}
            className="w-auto min-w-24 gap-2"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem data-analytics-id="admin.user.role.filter" value="all">{t('adminUsers.allRoles')}</SelectItem>
            {roleOptions.map(({ value, label }) => (
              <SelectItem key={value} data-analytics-id="admin.user.role.filter" value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(searchInput || search || statusFilter || roleFilter) && (
          <Button type="button" data-analytics-id="admin.user.clear" variant="ghost" onClick={resetFilters}>
            {t('adminUsers.resetFilters')}
          </Button>
        )}
      </form>

      <Card className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden shadow-none">
        {isLoading ? (
          <div role="status" className="space-y-2 p-3">
            <span className="sr-only">{t('common.loading')}</span>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-12 animate-shimmer rounded-md" />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="space-y-2 p-8 text-center">
            <p>{t('adminUsers.loadError')}</p>
            <Button data-analytics-id="admin.user.retry" variant="outline" onClick={() => void refetch()}>
              {t('adminUsers.retry')}
            </Button>
          </div>
        ) : !data?.items.length ? (
          <div className="space-y-2 p-8 text-center text-muted-foreground">
            <p>{t('adminUsers.empty')}</p>
            {(search || statusFilter || roleFilter) && (
              <Button variant="outline" data-analytics-id="admin.user.clear" onClick={resetFilters}>
                {t('adminUsers.resetFilters')}
              </Button>
            )}
          </div>
        ) : (
          <TooltipProvider delayDuration={400}>
            {approveUserMutation.isError && (
              <p role="alert" className="shrink-0 p-2 text-sm text-destructive">
                {t('adminUsers.actionFailed')}
              </p>
            )}
            <Table ref={tableRef} className="min-w-[84rem]" containerClassName="min-h-0 flex-1 overscroll-contain">
              <TableHeader className="sticky top-0 z-[2] bg-secondary">
                <TableRow>
                  {[
                    'colUsername',
                    'stats.publishedTotal',
                    'stats.receivedLikeCount',
                    'stats.downloadCount',
                    'employment',
                    'time',
                    'colRole',
                    'colStatus',
                    'colActions',
                  ].map(column => (
                    <TableHead
                      key={column}
                      scope="col"
                      className={cn(
                        'whitespace-nowrap',
                        column === 'colUsername' && 'md:sticky md:left-0 md:z-[3] md:bg-secondary',
                        (column.startsWith('stats.') || column === 'colActions') && 'text-right',
                        column === 'employment' && 'pl-[calc(var(--table-cell-padding)+1.5rem)]',
                      )}
                    >
                      {column.startsWith('stats.') ? (
                        <Tooltip text={t('adminUsers.stats.assetsHint')}>
                          <span>{t(`adminUsers.${column}`)}</span>
                        </Tooltip>
                      ) : t(`adminUsers.${column}`)}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((user) => (
                  <AdminUserRow
                    key={user.userId}
                    user={user}
                    approving={approveUserMutation.isPending}
                    onApprove={() => approveUserMutation.mutate(user.userId)}
                    onEdit={() => handleChangeRole(user)}
                    onToggle={() => handleToggleStatus(user, user.status === 'ACTIVE' ? 'ban' : 'unban')}
                    onReset={() => handleTriggerPasswordReset(user)}
                  />
                ))}
              </TableBody>
            </Table>
            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5">
              <span className="text-xs text-muted-foreground">
                {t('adminUsers.totalRecords', { total: data.total, page: page + 1 })}
              </span>
              <Pagination
                analyticsId="admin.user.pagination"
                previousAnalyticsId="admin.user.previous"
                nextAnalyticsId="admin.user.next"
                compact
                mobileCompact
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </footer>
          </TooltipProvider>
        )}
      </Card>

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent closeAnalyticsId="admin.user.role.cancel">
          <DialogHeader>
            <DialogTitle>{t('adminUsers.changeRoleTitle')}</DialogTitle>
            <DialogDescription>
              {t('adminUsers.changeRoleDesc', { username: selectedUser?.username })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="role">{t('adminUsers.roleLabel')}</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger data-analytics-id="admin.user.role.interact" id="role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((roleOption) => (
                    <SelectItem
                      data-analytics-id="admin.user.role.select"
                      key={roleOption.value}
                      value={roleOption.value}
                    >
                      {roleOption.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {t('adminUsers.actionFailed')}
            </p>
          )}
          <DialogFooter>
            <Button
              data-analytics-id="admin.user.role.cancel"
              variant="outline"
              onClick={() => setRoleDialogOpen(false)}
            >
              {t('dialog.cancel')}
            </Button>
            <Button
              data-analytics-id="admin.user.role.confirm"
              onClick={confirmRoleChange}
              disabled={
                updateRoleMutation.isPending ||
                !selectedUser ||
                !newRole ||
                newRole === (selectedUser.platformRoles[0] || 'USER')
              }
            >
              {t('dialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent
          closeAnalyticsId={
            actionType === 'ban'
              ? 'admin.user.disable.cancel'
              : actionType === 'unban'
                ? 'admin.user.enable.cancel'
                : 'admin.user.password.reset.cancel'
          }
        >
          <DialogHeader>
            <DialogTitle>{t('adminUsers.confirmAction')}</DialogTitle>
            <DialogDescription>
              {actionType === 'ban'
                ? t('adminUsers.confirmDisable', { username: selectedUser?.username })
                : actionType === 'unban'
                  ? t('adminUsers.confirmEnable', { username: selectedUser?.username })
                  : t('adminUsers.confirmResetPassword', { username: selectedUser?.username })}
            </DialogDescription>
          </DialogHeader>
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {t('adminUsers.actionFailed')}
            </p>
          )}
          <DialogFooter>
            <Button
              data-analytics-id={
                actionType === 'ban'
                  ? 'admin.user.disable.cancel'
                  : actionType === 'unban'
                    ? 'admin.user.enable.cancel'
                    : 'admin.user.password.reset.cancel'
              }
              variant="outline"
              onClick={() => setConfirmDialogOpen(false)}
            >
              {t('dialog.cancel')}
            </Button>
            <Button
              data-analytics-id={
                actionType === 'ban'
                  ? 'admin.user.disable.confirm'
                  : actionType === 'unban'
                    ? 'admin.user.enable.confirm'
                    : 'admin.user.password.reset.confirm'
              }
              onClick={confirmUserAction}
              disabled={
                disableUserMutation.isPending ||
                enableUserMutation.isPending ||
                triggerPasswordResetMutation.isPending
              }
            >
              {t('dialog.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
