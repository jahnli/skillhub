import { UserAvatarInline, type UserAvatarProfile } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart3, Bell, Boxes, ClipboardCheck, Clock3, Download, GitBranch, Heart, Star } from 'lucide-react'
import { useAuth } from '@/features/auth/use-auth'
import { avatarProfileForViewer } from '@/shared/lib/avatar-profile'
import skillStack from './skill-stack.svg'
import type { AdminUser } from './use-admin-users'
import { formatLocalDateTimeWithSeconds, parseServerDateTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'

const engagement = [
  ['receivedLikeCount', Heart, 'text-destructive'],
  ['downloadCount', Download, 'text-primary'],
  ['receivedStarCount', Star, 'text-warning'],
  ['receivedSubscriptionCount', Bell, 'text-[hsl(var(--glow-accent))]'],
] as const
const contributions = [
  ['recentVersionCount', GitBranch],
  ['createdSuiteCount', Boxes],
  ['pendingReviewCount', ClipboardCheck],
] as const

/** Reads the list snapshot; opening statistics does not fetch per-user data. */
export function AdminUserStatistics({ user, profile }: { user: AdminUser; profile: UserAvatarProfile }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const { t, i18n } = useTranslation()
  const { user: viewer } = useAuth(false)
  const stats = user.statistics
  const numbers = new Intl.NumberFormat(i18n.language)
  const format = (value?: number) => value == null ? '—' : numbers.format(value)
  const total = format(user.skillCount)
  const published = format(stats?.publishedSkillCount)
  const skillCounts = [['skillCount', total], ['publishedSkillCount', published]] as const

  return (
    <Dialog onOpenChange={open => { if (!open) setPreviewOpen(false) }}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="link"
          size="xs"
          className="px-0 text-sm tabular-nums after:absolute after:inset-0 active:transform-none"
          data-analytics-id="admin.user.statistics"
          aria-label={t('adminUsers.stats.view', { username: user.username, published, total })}
        >
          {published} / {total}
        </Button>
      </DialogTrigger>
      <DialogContent
        ref={setContainer}
        closeAnalyticsId="admin.user.statistics.close"
        className="flex max-h-[calc(100dvh-2rem)] w-[min(calc(100vw-2rem),48rem)] flex-col gap-0 overflow-visible p-0 md:[&>button]:right-6 md:[&>button]:top-6"
        onOpenAutoFocus={event => {
          // Focusing the first avatar on mount would immediately cover the statistics.
          event.preventDefault()
          titleRef.current?.focus()
        }}
        onEscapeKeyDown={event => {
          if (previewOpen) {
            event.preventDefault()
            setPreviewOpen(false)
          }
        }}
      >
        <DialogHeader className="shrink-0 flex-row flex-wrap items-center gap-x-4 gap-y-2 space-y-0 px-4 pb-4 pt-5 pr-14 text-left sm:pl-6 md:py-6 md:pl-8 md:pr-16">
          <DialogTitle tabIndex={-1} ref={titleRef} className="flex items-center gap-2 text-lg outline-none sm:text-xl">
            <BarChart3 aria-hidden size={21} className="shrink-0 text-primary" />
            {t('adminUsers.stats.title')}
          </DialogTitle>
          <DialogDescription className="sr-only">{t('adminUsers.stats.description')}</DialogDescription>
          <div className="min-w-0 max-w-full text-sm font-medium sm:border-l sm:pl-4">
            <UserAvatarInline
              user={{ name: user.username, userId: user.userId, avatarUrl: user.avatarUrl }}
              profile={avatarProfileForViewer(profile, viewer?.platformRoles)}
              size="medium"
              nameClassName="!text-inherit"
              locale={i18n.resolvedLanguage || i18n.language}
              preview={{
                container: container ?? undefined,
                label: t('adminUsers.viewProfile', { username: user.username }),
                open: previewOpen,
                onOpenChange: setPreviewOpen,
              }}
            />
          </div>
        </DialogHeader>
        <div className="min-h-0 space-y-6 overflow-y-auto overscroll-contain px-4 pb-5 [overflow-wrap:anywhere] sm:px-6 md:space-y-7 md:px-8 md:pb-7">
          <section aria-label={t('adminUsers.stats.assets')} className="overflow-hidden rounded-lg border border-primary/15">
            <div className="relative bg-gradient-to-r from-primary/5 to-primary/15 py-5 sm:py-6 md:py-8">
              <img
                src={skillStack}
                alt=""
                className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-2/5 object-contain object-right [mask-image:linear-gradient(to_right,transparent,black_25%)] sm:block"
              />
              <dl className="grid grid-cols-2 divide-x divide-primary/20 text-center sm:w-3/5">
                {skillCounts.map(([key, count]) => (
                  <div key={key} className="flex min-w-0 flex-col justify-between px-2 sm:px-3">
                    <dt className="text-sm font-medium text-muted-foreground">{t(`adminUsers.stats.${key}`)}</dt>
                    <dd className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-primary sm:text-4xl md:mt-3">{count}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <dl className="grid grid-cols-2 gap-y-5 py-5 sm:grid-cols-4 sm:divide-x md:py-6">
              {engagement.map(([key, Icon, color]) => (
                <div key={key} className="flex min-w-0 flex-col justify-between gap-1.5 px-2 text-center even:border-l md:gap-2">
                  <dt className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm sm:flex-nowrap text-muted-foreground/80">
                    <Icon aria-hidden size={16} fill="currentColor" fillOpacity={0.12} className={`shrink-0 ${color}`} />
                    {t(`adminUsers.stats.${key}`)}
                  </dt>
                  <dd className="text-xl font-semibold tabular-nums">{format(stats?.[key])}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-label={t('adminUsers.stats.contributions')}>
            <h3 className="mb-2 flex items-center gap-2 text-base font-semibold before:h-4 before:w-1 before:rounded-full before:bg-primary">
              {t('adminUsers.stats.contributions')}
            </h3>
            <dl className="divide-y divide-border/60 text-sm">
              {contributions.map(([key, Icon]) => (
                <div key={key} className="flex items-center justify-between gap-4 py-2.5 md:py-3.5">
                  <dt className="flex items-center gap-2.5 text-muted-foreground/80">
                    <Icon aria-hidden size={16} className="shrink-0 text-primary/75" />
                    {t(`adminUsers.stats.${key}`)}
                  </dt>
                  <dd className="max-w-[50%] shrink-0 text-right text-base font-semibold tabular-nums">{format(stats?.[key])}</dd>
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 md:pt-4">
                <dt className="flex items-center gap-2.5 text-muted-foreground/80">
                  <Clock3 aria-hidden size={16} className="shrink-0 text-primary/75" />
                  {t('adminUsers.stats.lastPublishedAt')}
                </dt>
                <dd className="font-medium tabular-nums">
                  {stats?.lastPublishedAt ? (
                    <time dateTime={parseServerDateTime(stats.lastPublishedAt).toISOString()}>
                      {formatLocalDateTimeWithSeconds(stats.lastPublishedAt)}
                    </time>
                  ) : '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
