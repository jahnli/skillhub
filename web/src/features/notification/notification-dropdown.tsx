import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Bell, CheckCheck, ClipboardCheck, Flag, Inbox, List, Loader2, PackageCheck, TrendingUp, UserRound } from 'lucide-react'
import type { NotificationItem } from '@/api/types'
import { getNotificationItems } from './notification-page'
import { resolveNotificationDisplay } from './notification-content'
import { useAuth } from '@/features/auth/use-auth'
import { useNotificationList, useMarkAllRead, useMarkRead } from './use-notifications'
import { notificationNavigation } from './notification-target'
import { formatRelativeTime } from '@/shared/lib/format-relative-time'

interface Props {
  onClose: () => void
}

const CATEGORY_ICONS = {
  PUBLISH: PackageCheck,
  REVIEW: ClipboardCheck,
  PROMOTION: TrendingUp,
  REPORT: Flag,
  OWNERSHIP: UserRound,
} satisfies Record<NotificationItem['category'], typeof Bell>

/**
 * Dropdown panel showing the latest 5 notifications with mark-all-read and view-all actions.
 */
export function NotificationDropdown({ onClose }: Props) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, isPending, isError } = useNotificationList(user?.userId, 0, 5)
  const markAllRead = useMarkAllRead(user?.userId)
  const markRead = useMarkRead(user?.userId)

  const notifications = getNotificationItems(data)

  function handleItemClick(item: NotificationItem) {
    if (item.status === 'UNREAD') {
      markRead.mutate(item.id)
    }
    onClose()
  }

  function handleMarkAllRead() {
    markAllRead.mutate()
  }

  return (
    <div
      className="absolute right-0 top-10 z-50 w-80 rounded-xl border bg-popover text-popover-foreground shadow-lg"
      style={{ borderColor: 'hsl(var(--border))' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
        <span className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>
          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t('notification.title')}
        </span>
        <button data-analytics-id="notification.all.read"
          type="button"
          onClick={handleMarkAllRead}
          disabled={markAllRead.isPending || notifications.length === 0}
          className="inline-flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity disabled:opacity-40"
          style={{ color: 'hsl(var(--text-secondary))' }}
        >
          <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('notification.markAllRead')}
        </button>
      </div>

      {/* Body */}
      <ul className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'hsl(var(--border))' }}>
        {isPending ? (
          <li className="flex items-center justify-center gap-2 px-4 py-6 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <span role="status">{t('common.loading')}</span>
          </li>
        ) : isError && notifications.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-destructive">
            <span role="alert">{t('notification.loadFailed')}</span>
          </li>
        ) : notifications.length === 0 ? (
          <li className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Inbox className="h-6 w-6" aria-hidden="true" />
            {t('notification.empty')}
          </li>
        ) : (
          notifications.map((item) => (
            <li key={item.id}>
              {(() => {
                const display = resolveNotificationDisplay(item, i18n.language)
                const CategoryIcon = CATEGORY_ICONS[item.category] ?? Bell
                return (
              <Link data-analytics-id={item.targetRoute?.startsWith('/') && !item.targetRoute.startsWith('//') ? 'notification.target.provided.open' : item.entityType?.toLowerCase() === 'review' ? item.entityId ? 'notification.review.detail.open' : 'notification.review.list.open' : item.entityType?.toLowerCase() === 'report' ? 'notification.report.open' : item.entityType?.toLowerCase() === 'promotion' ? 'notification.promotion.open' : 'notification.fallback.open'}
                {...notificationNavigation(item)}
                onClick={() => handleItemClick(item)}
                className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted"
              >
                <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" aria-hidden="true">
                  <CategoryIcon className="h-4 w-4" />
                  {item.status === 'UNREAD' ? (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-destructive" />
                  ) : null}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate" style={{ color: 'hsl(var(--foreground))' }}>
                    {display.title}
                  </p>
                  {display.description ? (
                    <p className="mt-0.5 truncate text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {display.description}
                    </p>
                  ) : null}
                  <p className="text-xs mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {t('notification.timeAgo', { time: formatRelativeTime(item.createdAt, i18n.language) })}
                  </p>
                </div>
              </Link>
                )
              })()}
            </li>
          ))
        )}
      </ul>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t text-center" style={{ borderColor: 'hsl(var(--border))' }}>
        <Link data-analytics-id="notification.list.open"
          to="/dashboard/notifications"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity"
          style={{ color: 'hsl(var(--text-secondary))' }}
        >
          <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t('notification.viewAll')}
        </Link>
      </div>
    </div>
  )
}
