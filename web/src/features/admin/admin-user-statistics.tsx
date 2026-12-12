import { Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from './use-admin-users'
import { UserSummary } from '@/shared/components/user-summary'
import { formatLocalDateTimeWithSeconds, parseServerDateTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/button'
import { Tooltip } from '@/shared/ui/tooltip'

export function AdminUserLastPublished({ value }: { value?: string | null }) {
  const { t } = useTranslation()
  return (
    <Tooltip text={t('adminUsers.stats.lastPublishedAt')}>
      <span className="mt-1 flex items-center gap-2 whitespace-nowrap text-sm text-muted-foreground"
        aria-label={`${t('adminUsers.stats.lastPublishedAt')}: ${formatLocalDateTimeWithSeconds(value)}`}>
        <Upload size={14} className="shrink-0" aria-hidden="true" />
        {value ? <time dateTime={parseServerDateTime(value).toISOString()}>{formatLocalDateTimeWithSeconds(value)}</time> : '—'}
      </span>
    </Tooltip>
  )
}

/** Uses the page's statistics snapshot; opening details never fetches per-user data. */
export function AdminUserStatistics({ user, id, onClose }: { user: AdminUser; id: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const stats = user.statistics
  const format = (value?: number) => value == null ? '—' : new Intl.NumberFormat(i18n.language).format(value)
  const assets = [
    ['skillCount', user.skillCount],
    ['publishedSkillCount', stats?.publishedSkillCount],
    ['receivedLikeCount', stats?.receivedLikeCount],
    ['downloadCount', stats?.downloadCount],
    ['receivedStarCount', stats?.receivedStarCount],
    ['receivedSubscriptionCount', stats?.receivedSubscriptionCount],
  ] as const
  const contributions = [
    ['recentVersionCount', stats?.recentVersionCount],
    ['createdSuiteCount', stats?.createdSuiteCount],
    ['pendingReviewCount', stats?.pendingReviewCount],
  ] as const

  return (
    <section id={id} role="region" aria-label={t('adminUsers.stats.view', { username: user.username })}
      className="space-y-4 whitespace-normal p-3 text-left md:p-4"
      onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
      <div className="flex items-start justify-between gap-3">
        <UserSummary name={user.username} account={user.userId} avatarUrl={user.avatarUrl} />
        <Button variant="ghost" size="xs" onClick={onClose}>{t('adminUsers.stats.collapse')}</Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3" aria-label={t('adminUsers.stats.assets')}>
          <h3 className="text-sm font-medium">{t('adminUsers.stats.assets')}</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {assets.map(([key, value]) => (
              <div key={key}>
                <dt className="text-xs text-muted-foreground">{t(`adminUsers.stats.${key}`)}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{format(value)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">{t('adminUsers.stats.assetsHint')}</p>
        </section>
        <section className="space-y-3" aria-label={t('adminUsers.stats.contributions')}>
          <h3 className="text-sm font-medium">{t('adminUsers.stats.contributions')}</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {contributions.map(([key, value]) => (
              <div key={key}>
                <dt className="text-xs text-muted-foreground">{t(`adminUsers.stats.${key}`)}</dt>
                <dd className="mt-1 text-lg font-semibold tabular-nums">{format(value)}</dd>
              </div>
            ))}
            <div className="col-span-2">
              <dt className="text-xs text-muted-foreground">{t('adminUsers.stats.lastPublishedAt')}</dt>
              <dd className="mt-1 text-sm tabular-nums">{formatLocalDateTimeWithSeconds(stats?.lastPublishedAt)}</dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">{t('adminUsers.stats.contributionsHint')}</p>
        </section>
      </div>
    </section>
  )
}
