import { UserSummary } from '@/shared/components/user-summary'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { UserAvatarLink } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useTranslation } from 'react-i18next'
import { ThumbsUp } from 'lucide-react'
import { useAuth } from '@/features/auth/use-auth'
import { buildApiUrl } from '@/api/client'
import { formatLocalDateTime } from '@/shared/lib/date-time'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { getSkillDirectoryProfile } from '@/shared/lib/skill-directory-profile'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { useSetSkillLike, useSkillLikes, useSkillLikeUsers, type SkillLikeUser } from './use-skill-likes'
import './skill-likes.css'

interface SkillLikesProps {
  skillId: number
  canInteract: boolean
  onRequireLogin: () => void
}

// Fixed paths keep the one-shot feedback stable during request updates.
const bubbles = [
  [-42, -32], [-26, -60], [5, -78], [32, -56], [48, -24], [-50, -54],
  [-15, -86], [20, -38], [40, -72], [-36, -22], [0, -48], [54, -44],
].map(([x, y], index) => ({
  '--bubble-start-x': `${x * 0.3}px`,
  '--bubble-x': `${x}px`,
  '--bubble-y': `${y}px`,
  '--bubble-drift': `${x + (index % 2 ? 6 : -6)}px`,
  '--bubble-size': `${index % 3 === 2 ? 10 : 8 + (index % 4) * 3}px`,
  '--bubble-color': ['210 95% 65%', '259 90% 75%', '326 85% 73%', '177 65% 53%'][index % 4],
  '--bubble-delay': `${(index % 4) * 10}ms`,
  '--bubble-duration': `${360 + (index % 3) * 40}ms`,
} as CSSProperties))

function useLikeButtonMotion(skillId: number, userId?: string) {
  const animation = useRef<Animation | null>(null)
  const pressing = useRef(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const cancel = () => { animation.current?.cancel(); pressing.current = false }
    preference.addEventListener('change', cancel)
    return () => { preference.removeEventListener('change', cancel); cancel() }
  }, [skillId, userId])

  function move(button: HTMLButtonElement, pressed: boolean, celebrating = false) {
    pressing.current = pressed
    if (!button.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // Sample before cancelling so interrupted presses continue from the visible shape.
    const transform = getComputedStyle(button).transform
    animation.current?.cancel()
    animation.current = button.animate(pressed ? [
      { transform }, { transform: 'scale(1.12, 0.78)' },
    ] : [
      { transform },
      { transform: celebrating ? 'scale(1.1, 0.82)' : 'scale(1.04, 0.94)', offset: 0.16 },
      { transform: celebrating ? 'translateY(-3px) scale(0.92, 1.1)' : 'scale(0.98, 1.03)', offset: 0.42 },
      { transform: celebrating ? 'translateY(1px) scale(1.06, 0.94)' : 'scale(1.01, 0.99)', offset: 0.7 },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: pressed ? 55 : celebrating ? 240 : 180, easing: 'ease-out', fill: pressed ? 'forwards' : 'none' })
  }

  return {
    press: (button: HTMLButtonElement) => move(button, true),
    release: (button: HTMLButtonElement, celebrating: boolean) => move(button, false, celebrating),
    cancel: (button: HTMLButtonElement) => { if (pressing.current) move(button, false) },
  }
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
  const profile = user && person.profile ? getSkillDirectoryProfile(person.profile, user.platformRoles) : undefined

  return <UserAvatarLink
    contact={{ platform: 'feishu', openId: profile?.feishuOpenId }}
    user={{ name, avatarUrl, userId: '' }}
    profile={{ ...profile, name: profile?.name || name, avatarUrl: profile?.avatarUrl || avatarUrl }}
    size="small"
    locale={i18n.resolvedLanguage || i18n.language}
    preview={{
      open: previewOpen && !listOpen,
      onOpenChange: setPreviewOpen,
      container: getPortalContainer(),
      label: t('skillLikes.profile', { name }),
      side: 'bottom',
      renderTrigger: profile?.feishuOpenId ? undefined : content => <Button
        data-analytics-id="skill.likes.open"
        variant="ghost"
        className="h-7 w-7 rounded-full p-0 hover:bg-transparent"
        aria-label={t('skillLikes.profile', { name })}
        onClick={event => { setPreviewOpen(false); onShowLikes(event.currentTarget) }}
      >{content}</Button>,
    }}
  />
}

interface AvatarEntry {
  person: SkillLikeUser
  position: number
  exiting: boolean
}

function MovingLikeAvatar({ entry, onExited, children }: {
  entry: AvatarEntry
  onExited: (id: SkillLikeUser['id']) => void
  children: ReactNode
}) {
  const element = useRef<HTMLSpanElement>(null)
  const animation = useRef<Animation | null>(null)
  const mounted = useRef(false)
  const { position, exiting, person } = entry

  useLayoutEffect(() => {
    const node = element.current!
    if (exiting && node.contains(document.activeElement)) {
      node.closest('section')?.querySelector<HTMLButtonElement>('.skill-like-control > button')?.focus()
    }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const current = getComputedStyle(node)
    const from = mounted.current
      ? { transform: current.transform, opacity: current.opacity }
      : { transform: `translate(${position}px, 5px) scale(0.94)`, opacity: '0' }
    mounted.current = true
    animation.current?.cancel()
    const transform = `translate(${position}px, ${exiting ? 4 : 0}px) scale(${exiting ? 0.96 : 1})`
    node.style.transform = transform
    node.style.opacity = exiting ? '0' : '1'
    const settle = () => {
      animation.current?.cancel()
      animation.current = null
      if (exiting) onExited(person.id)
    }
    if (!node.animate || preference.matches) settle()
    else {
      animation.current = node.animate([from, { transform, opacity: exiting ? '0' : '1' }], {
        duration: exiting ? 160 : 200,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
      animation.current.onfinish = settle
    }
    const reduceMotion = () => { if (preference.matches) settle() }
    preference.addEventListener('change', reduceMotion)
    return () => {
      preference.removeEventListener('change', reduceMotion)
      // Keep the visible frame until the next layout effect samples it.
      if (animation.current) animation.current.onfinish = null
    }
  }, [position, exiting, person.id, onExited])

  useEffect(() => () => { animation.current?.cancel() }, [])

  return <span ref={element} className="skill-like-avatar" inert={exiting} aria-hidden={exiting || undefined}
    onFocusCapture={() => { animation.current?.cancel(); animation.current = null }}>
    {children}
  </span>
}

function SkillLikeAvatars({ people, listOpen, onShowLikes }: {
  people: SkillLikeUser[]
  listOpen: boolean
  onShowLikes: (trigger: HTMLButtonElement) => void
}) {
  const [snapshot, setSnapshot] = useState<{ source: SkillLikeUser[]; entries: AvatarEntry[] }>({ source: [], entries: [] })
  if (snapshot.source !== people) {
    const entries = people.map((person, index) => ({ person, position: (index - (people.length - 1) / 2) * 32 - 14, exiting: false }))
    const ids = new Set(people.map(person => person.id))
    entries.push(...snapshot.entries.filter(entry => !ids.has(entry.person.id)).map(entry => ({ ...entry, exiting: true })))
    setSnapshot({ source: people, entries })
  }
  const removeExited = useCallback((id: SkillLikeUser['id']) => {
    setSnapshot(current => ({ ...current, entries: current.entries.filter(entry => entry.person.id !== id || !entry.exiting) }))
  }, [])

  return <div className="skill-like-avatars" data-visible={people.length > 0}>
    {snapshot.entries.map(entry => <MovingLikeAvatar key={entry.person.id} entry={entry} onExited={removeExited}>
      <SkillLikeAvatar person={entry.person} listOpen={listOpen || entry.exiting} onShowLikes={onShowLikes} />
    </MovingLikeAvatar>)}
  </div>
}

export function SkillLikes({ skillId, canInteract, onRequireLogin }: SkillLikesProps) {
  const { t, i18n } = useTranslation()
  const { user, isLoading: authLoading } = useAuth()
  const summary = useSkillLikes(skillId, user?.userId, !authLoading)
  const mutation = useSetSkillLike(skillId, user?.userId)
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const [celebration, setCelebration] = useState<{ skillId: number; userId: string; sequence: number } | null>(null)
  const celebrationSequence = useRef(0)
  const [intent, setIntent] = useState<{ skillId: number; userId: string; liked: boolean } | null>(null)
  const motion = useLikeButtonMotion(skillId, user?.userId)
  const listTrigger = useRef<HTMLButtonElement | null>(null)
  const users = useSkillLikeUsers(skillId, user?.userId, page, open && !authLoading)
  const total = summary.data?.total ?? 0
  const liked = summary.data?.liked ?? false
  const recent = useMemo(() => total > 0 ? (summary.data?.recentUsers ?? []).slice(0, 5) : [], [summary.data?.recentUsers, total])
  const listTotal = users.data?.total ?? total
  const celebrate = celebration?.skillId === skillId && celebration.userId === user?.userId
  // Immediate feedback for the pending intent; errors return to server state.
  const displayedLiked = mutation.isPending && intent?.skillId === skillId && intent.userId === user?.userId
    ? intent.liked : liked

  function showLikes(trigger: HTMLButtonElement) {
    listTrigger.current = trigger
    setPage(0)
    setOpen(true)
  }

  function toggle(button: HTMLButtonElement) {
    motion.release(button, !!user && !liked)
    if (!user) { onRequireLogin(); return }
    const sequence = ++celebrationSequence.current
    setIntent({ skillId, userId: user.userId, liked: !liked })
    if (!liked) setCelebration({ skillId, userId: user.userId, sequence })
    mutation.mutate(!liked, {
      onError: () => {
        setCelebration(current => current?.sequence === sequence ? null : current)
      },
    })
  }

  if (authLoading || summary.isPending) {
    return null
  }

  if (summary.isError && !summary.data) {
    return <div className="space-y-2 py-8 text-center">
      <p role="alert" className="text-sm text-destructive">{t('skillLikes.loadFailed')}</p>
      <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>{t('skillLikes.retry')}</Button>
    </div>
  }

  return (
    <section aria-label={t('skillLikes.section')} className="flex flex-col items-center pt-2">
      <div className="skill-like-control relative isolate" data-liked={displayedLiked}>
        {celebrate && <span key={celebration.sequence} aria-hidden="true" className="skill-like-burst pointer-events-none absolute inset-0 z-10">
          <span className="skill-like-halo absolute inset-0 rounded-full" />
          {bubbles.map((style, index) => <span key={index} style={style} className="skill-like-particle absolute left-1/2 top-1/2">
            <span className={index % 3 === 2 ? 'skill-like-sparkle' : 'skill-like-bubble'} />
          </span>)}
        </span>}
        <Button
          data-analytics-id={liked ? 'skill.like.remove' : 'skill.like.add'}
          variant={displayedLiked ? 'default' : 'outline'}
          size="icon"
          className={cn(
            'relative h-10 w-10 rounded-full border border-primary',
            !displayedLiked && 'text-primary hover:text-primary',
            mutation.isPending && 'disabled:opacity-100',
          )}
          aria-label={displayedLiked ? t('skillLikes.unlike') : t('skillLikes.like')}
          aria-pressed={displayedLiked}
          aria-busy={mutation.isPending}
          disabled={mutation.isPending || (!canInteract && !liked)}
          onPointerDown={event => { if (event.button === 0) motion.press(event.currentTarget) }}
          onPointerLeave={event => motion.cancel(event.currentTarget)}
          onPointerCancel={event => motion.cancel(event.currentTarget)}
          onBlur={event => motion.cancel(event.currentTarget)}
          onKeyDown={event => {
            if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) motion.press(event.currentTarget)
          }}
          onKeyUp={event => {
            if (event.key === ' ' || event.key === 'Enter') motion.cancel(event.currentTarget)
          }}
          onClick={event => toggle(event.currentTarget)}
        >
          <ThumbsUp aria-hidden="true" className="skill-like-icon h-5 w-5" />
        </Button>
      </div>
      {mutation.isError && <p role="alert" className="mt-3 text-sm text-destructive">{t('skillLikes.saveFailed')}</p>}
      {!canInteract && !liked && <p className="mt-3 text-xs text-muted-foreground">{t('skillLikes.unavailable')}</p>}
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) setPage(0) }}>
        <SkillLikeAvatars key={`${skillId}:${user?.userId ?? 'anonymous'}`} people={recent} listOpen={open} onShowLikes={showLikes} />
        {user && recent.some(person => person.profile?.feishuOpenId) && (
          <Button data-analytics-id="skill.likes.open" variant="ghost" size="sm" onClick={event => showLikes(event.currentTarget)}>
            {t('skillLikes.details', { count: total })}
          </Button>
        )}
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
                      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                        <UserSummary name={person.displayName || t('skillLikes.unknownUser')} avatarUrl={person.avatarUrl} inline />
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
