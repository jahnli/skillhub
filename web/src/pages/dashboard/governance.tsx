import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/features/auth/use-auth'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'
import { Pagination } from '@/shared/components/pagination'
import { Button } from '@/shared/ui/button'
import { GovernanceInbox } from '@/features/governance/governance-inbox'
import { GovernanceNotifications } from '@/features/governance/governance-notifications'
import { toast } from '@/shared/lib/toast'
import { GovernanceActivity } from '@/features/governance/governance-activity'
import { getGovernanceTotalPages } from '@/features/governance/governance-pagination'
import { GOVERNANCE_PAGE_SIZE, useGovernanceActivity, useGovernanceInbox, useGovernanceNotifications, useMarkGovernanceNotificationRead } from '@/features/governance/use-governance'

export function GovernancePage() {
  const { hasRole } = useAuth()
  const canManageCopies = hasRole('SKILL_ADMIN') || hasRole('SUPER_ADMIN')
  const { t } = useTranslation()
  const [reportPage, setReportPage] = useState(0)
  const [activityPage, setActivityPage] = useState(0)
  const [notificationPage, setNotificationPage] = useState(0)
  const notifications = useGovernanceNotifications(notificationPage, GOVERNANCE_PAGE_SIZE)
  const markRead = useMarkGovernanceNotificationRead()
  const markNotificationRead = (id: number) => markRead.mutate(id, { onError: (error) => toast.error(t('reviewCenter.notificationReadFailed'), error instanceof Error ? error.message : '') })
  const reports = useGovernanceInbox('REPORT', reportPage, GOVERNANCE_PAGE_SIZE)
  const activity = useGovernanceActivity(activityPage, GOVERNANCE_PAGE_SIZE)

  const totalPages = getGovernanceTotalPages(reports.data?.total ?? 0, reports.data?.size ?? GOVERNANCE_PAGE_SIZE)
  return <div className="space-y-9">
    <DashboardPageHeader title={t('reviewCenter.governanceTitle')} subtitle={t('reviewCenter.governanceDescription')} actions={
      <div className="flex flex-wrap gap-2">
        {canManageCopies && <Link to="/dashboard/promotions" className="inline-flex min-h-9 items-center rounded-lg border border-border/60 px-3 text-sm hover:bg-secondary">{t('promotions.title')}</Link>}
        <Link to="/dashboard/reviews" className="inline-flex min-h-9 items-center rounded-lg border border-border/60 px-3 text-sm hover:bg-secondary">{t('reviewCenter.governanceReviewLink')}</Link>
      </div>
    } />
    <section className="space-y-4" aria-label={t('reviewCenter.governancePendingReports')}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t('reviewCenter.governancePendingReports')}</h2><Link to="/dashboard/reports" className="text-sm font-medium underline-offset-4 hover:underline">{t('reviewCenter.viewAll')}</Link></div>
      {reports.isError ? <div role="alert" className="space-y-3 rounded-lg border p-5"><p className="text-sm text-destructive">{t('reviewCenter.loadFailed')}</p><Button variant="outline" onClick={() => void reports.refetch()}>{t('reviewCenter.retry')}</Button></div> : <GovernanceInbox items={reports.data?.items} isLoading={reports.isLoading} />}
      {totalPages > 1 && <Pagination analyticsId="governance.report.paginate" page={reportPage} totalPages={totalPages} onPageChange={setReportPage} />}
    </section>
    <details className="rounded-lg border border-border p-5">
      <summary className="cursor-pointer text-lg font-semibold">{t('reviewCenter.governanceNotifications')}</summary>
      <div className="mt-5 space-y-4">
        {notifications.isError ? <div role="alert" className="space-y-3"><p className="text-sm text-destructive">{t('reviewCenter.loadFailed')}</p><Button variant="outline" onClick={() => void notifications.refetch()}>{t('reviewCenter.retry')}</Button></div> : <GovernanceNotifications items={notifications.data?.items} isLoading={notifications.isLoading} onMarkRead={markNotificationRead} isMarkingRead={markRead.isPending} />}
        {getGovernanceTotalPages(notifications.data?.total ?? 0, notifications.data?.size ?? GOVERNANCE_PAGE_SIZE) > 1 && <Pagination analyticsId="governance.notification.paginate" page={notificationPage} totalPages={getGovernanceTotalPages(notifications.data?.total ?? 0, notifications.data?.size ?? GOVERNANCE_PAGE_SIZE)} onPageChange={setNotificationPage} />}
      </div>
    </details>
    <section className="space-y-4 border-t border-border pt-7"><h2 className="text-xl font-semibold">{t('reviewCenter.governanceActivity')}</h2>
      {activity.isError ? <div role="alert" className="space-y-3"><p className="text-sm text-destructive">{t('reviewCenter.loadFailed')}</p><Button variant="outline" onClick={() => void activity.refetch()}>{t('reviewCenter.retry')}</Button></div> : <GovernanceActivity items={activity.data?.items} isLoading={activity.isLoading} />}
      {getGovernanceTotalPages(activity.data?.total ?? 0, activity.data?.size ?? GOVERNANCE_PAGE_SIZE) > 1 && <Pagination analyticsId="governance.activity.paginate" page={activityPage} totalPages={getGovernanceTotalPages(activity.data?.total ?? 0, activity.data?.size ?? GOVERNANCE_PAGE_SIZE)} onPageChange={setActivityPage} />}
    </section>
  </div>
}
