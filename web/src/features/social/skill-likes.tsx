import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { useRef, useState } from 'react'
import { UserAvatar as ProfileAvatar } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useTranslation } from 'react-i18next'
import { ThumbsUp } from 'lucide-react'
import { useAuth } from '@/features/auth/use-auth'
import { buildApiUrl } from '@/api/client'
import { UserAvatar } from '@/shared/components/user-avatar'
import { formatLocalDateTime } from '@/shared/lib/date-time'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { getSkillDirectoryProfile } from '@/shared/lib/skill-directory-profile'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog'
import { useSetSkillLike, useSkillLikes, useSkillLikeUsers, type SkillLikeUser } from './use-skill-likes'

interface SkillLikesProps {
  skillId: number
  canInteract: boolean
  onRequireLogin: () => void
}

function SkillLikeAvatar({ person, listOpen, onShowLikes }: {
  person: SkillLikeUser
  listOpen: boolean
  onShowLikes: (trigger: HTMLButtonElement) => void
}) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [previewOpen, setPreviewOpen] = useState(false)
  const name = person.displayName?.trim() || t('skillLikes.unknownUser')
  const url = person.avatarUrl?.trim()
  const avatarUrl = url?.startsWith('/') && !url.startsWith('//') ? buildApiUrl(url) : url
  const profile = user && person.profile ? getSkillDirectoryProfile(person.profile) : undefined

  return <ProfileAvatar
    user={{ name, avatarUrl, userId: '' }}
    profile={{ ...profile, name: profile?.name || name, avatarUrl: profile?.avatarUrl || avatarUrl }}
    size={24}
    className="!gap-0 [&>.si-identity-text]:hidden"
    locale={i18n.resolvedLanguage || i18n.language}
    preview={{
      open: previewOpen && !listOpen,
      onOpenChange: setPreviewOpen,
      container: getPortalContainer(),
      label: t('skillLikes.profile', { name }),
      side: 'bottom',
      renderTrigger: content => <Button
        data-analytics-id="skill.likes.open"
        variant="ghost"
        className="h-7 w-7 rounded-full p-0 hover:bg-transparent"
        aria-label={t('skillLikes.profile', { name })}
        onClick={event => { setPreviewOpen(false); onShowLikes(event.currentTarget) }}
      >{content}</Button>,
    }}
  />
}

export function SkillLikes({ skillId, canInteract, onRequireLogin }: SkillLikesProps) {
  const { t, i18n } = useTranslation()
  const { user, isLoading: authLoading } = useAuth()
  const summary = useSkillLikes(skillId, user?.userId, !authLoading)
  const mutation = useSetSkillLike(skillId, user?.userId)
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const listTrigger = useRef<HTMLButtonElement | null>(null)
  const users = useSkillLikeUsers(skillId, user?.userId, page, open && !authLoading)
  const total = summary.data?.total ?? 0
  const liked = summary.data?.liked ?? false
  const recent = (summary.data?.recentUsers ?? []).slice(0, 5)
  const listTotal = users.data?.total ?? total

  function toggle() {
    if (!user) { onRequireLogin(); return }
    mutation.mutate(!liked)
  }

  if (authLoading || summary.isPending) {
    return null
  }

  if (summary.isError) {
    return <div className="space-y-2 py-8 text-center">
      <p role="alert" className="text-sm text-destructive">{t('skillLikes.loadFailed')}</p>
      <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>{t('skillLikes.retry')}</Button>
    </div>
  }

  return (
    <section aria-label={t('skillLikes.section')} className="flex flex-col items-center gap-3 pt-2">
      <Button
        data-analytics-id={liked ? 'skill.like.remove' : 'skill.like.add'}
        variant={liked ? 'default' : 'outline'}
        size="icon"
        className={cn('h-10 w-10 rounded-full border-primary', !liked && 'text-primary hover:text-primary')}
        aria-label={liked ? t('skillLikes.unlike') : t('skillLikes.like')}
        aria-pressed={liked}
        aria-busy={mutation.isPending}
        disabled={mutation.isPending || summary.isFetching || (!canInteract && !liked)}
        onClick={toggle}
      >
        <ThumbsUp aria-hidden="true" className={cn('h-5 w-5', liked && 'fill-current')} />
      </Button>
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{t('skillLikes.saveFailed')}</p>}
      {!canInteract && !liked && <p className="text-xs text-muted-foreground">{t('skillLikes.unavailable')}</p>}
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) setPage(0) }}>
        {total > 0 && <div className="flex items-center gap-1">
          {recent.map(person => <SkillLikeAvatar key={person.id} person={person} listOpen={open} onShowLikes={trigger => {
            listTrigger.current = trigger
            setPage(0)
            setOpen(true)
          }} />)}
          {total > recent.length && <DialogTrigger asChild>
            <Button data-analytics-id="skill.likes.open" variant="ghost" className="h-7 min-w-7 rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground" aria-label={t('skillLikes.details', { count: total })} onClick={() => { listTrigger.current = null }}>
              +{total - recent.length}
            </Button>
          </DialogTrigger>}
        </div>}
        <DialogContent closeAnalyticsId="skill.likes.close" onCloseAutoFocus={event => {
          if (listTrigger.current) {
            event.preventDefault()
            listTrigger.current.focus()
            listTrigger.current = null
          }
        }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {t('skillLikes.title')}
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-2 text-xs font-medium tabular-nums text-muted-foreground">{listTotal}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">{t('skillLikes.description')}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[min(60vh,28rem)] overflow-y-auto">
            {users.isPending ? <p className="py-8 text-center text-sm text-muted-foreground"><LoadingIndicator label={t('skillLikes.loading')} /></p>
              : users.isError ? <div className="space-y-3 py-6 text-center">
                <p role="alert" className="text-sm text-destructive">{t('skillLikes.loadFailed')}</p>
                <Button variant="outline" onClick={() => void users.refetch()}>{t('skillLikes.retry')}</Button>
              </div>
                : !(users.data?.items?.length) ? <p className="py-8 text-center text-sm text-muted-foreground">{t('skillLikes.empty')}</p>
                  : <ul className="space-y-4">
                    {users.data.items.map((person) => <li key={person.id} className="flex items-center gap-3">
                      <UserAvatar name={person.displayName || t('skillLikes.unknownUser')} url={person.avatarUrl} size={32} />
                      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                        <span className="min-w-0 flex-1 break-words text-sm">{person.displayName || t('skillLikes.unknownUser')}</span>
                        <time dateTime={person.likedAt} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {formatLocalDateTime(person.likedAt, i18n.language, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </div>
                    </li>)}
                  </ul>}
          </div>
          {(page > 0 || listTotal > 20) && <div className="flex items-center justify-between gap-3 border-t pt-4">
            <Button data-analytics-id="skill.likes.previous" variant="outline" size="sm" disabled={page === 0 || users.isFetching} onClick={() => setPage(page - 1)}>{t('skillLikes.previous')}</Button>
            <span className="text-xs text-muted-foreground">{t('skillLikes.page', { page: page + 1 })}</span>
            <Button data-analytics-id="skill.likes.next" variant="outline" size="sm" disabled={users.isError || users.isFetching || (page + 1) * 20 >= listTotal} onClick={() => setPage(page + 1)}>{t('skillLikes.next')}</Button>
          </div>}
        </DialogContent>
      </Dialog>
    </section>
  )
}
