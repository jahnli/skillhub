import * as Popover from '@radix-ui/react-popover'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AdminUser } from './use-admin-users'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { AdminUserProfileDetails } from './admin-user-profile-details'
import { Button } from '@/shared/ui/button'

export function AdminUserAvatar({
  user,
  roles,
}: {
  user: AdminUser
  roles: string[]
}) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'closed' | 'hover' | 'pinned'>('closed')
  const [failedUrl, setFailedUrl] = useState<string>()
  const restoreFocus = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const clearTimer = () => clearTimeout(timer.current)
  useEffect(() => () => clearTimeout(timer.current), [])

  function scheduleHover(open: boolean) {
    clearTimer()
    timer.current = setTimeout(
      () => {
        setMode((current) => (current === 'pinned' ? current : open ? 'hover' : 'closed'))
      },
      open ? 100 : 200,
    )
  }

  const src = user.avatarUrl?.trim()
  const avatar =
    src && src !== failedUrl ? (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
        onError={() => setFailedUrl(src)}
      />
    ) : (
      Array.from(user.username)[0]
    )
  const label = t('adminUsers.viewProfile', { username: user.username })
  return (
    <Popover.Root
      open={mode !== 'closed'}
      onOpenChange={(open) => {
        clearTimer()
        setMode(open ? 'pinned' : 'closed')
      }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          data-analytics-id="admin.user.profile.open"
          className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary/10 p-0 text-primary"
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse' && mode !== 'pinned') {
              restoreFocus.current = false
              scheduleHover(true)
            }
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') scheduleHover(false)
          }}
          onClick={(event) => {
            event.preventDefault()
            clearTimer()
            restoreFocus.current = true
            setMode((current) => (current === 'pinned' ? 'closed' : 'pinned'))
          }}
        >
          {avatar}
        </Button>
      </Popover.Trigger>
      <Popover.Portal container={getPortalContainer()}>
        <Popover.Content
          side={mode !== 'closed' && window.matchMedia('(max-width: 767px)').matches ? 'bottom' : 'right'}
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label={label}
          className="z-50 max-h-[min(48rem,var(--radix-popover-content-available-height))] w-[24rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-lg border border-border/80 bg-popover text-popover-foreground shadow-xl"
          onPointerEnter={clearTimer}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') scheduleHover(false)
          }}
          onOpenAutoFocus={(event) => {
            if (mode === 'hover') event.preventDefault()
          }}
          onCloseAutoFocus={(event) => {
            if (!restoreFocus.current) event.preventDefault()
          }}
        >
          <AdminUserProfileDetails user={user} roles={roles} avatar={avatar} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
