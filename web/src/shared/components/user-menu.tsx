import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Boxes, LayoutDashboard, LogOut, Package, UserRound } from 'lucide-react'
import { authApi } from '@/api/client'
import { clearSessionScopedQueries } from '@/features/notification/notification-session'
import { withBasePath } from '@/shared/lib/base-path'
import { handleApiError } from '@/shared/lib/api-error'
import { cn } from '@/shared/lib/utils'

interface User {
  displayName: string
  avatarUrl?: string
  platformRoles?: string[]
  oauthProvider?: string
  canChangePassword?: boolean
  skillHandoverEnabled?: boolean
}

interface UserMenuProps {
  user: User
  triggerClassName?: string
}

export function UserMenu({ user, triggerClassName }: UserMenuProps) {
  const { t } = useTranslation()
  const logoutHintId = useId()
  const logoutHint = user.oauthProvider?.startsWith('enterprise-cas:') ? 'organizationCas.logoutHint'
    : user.oauthProvider?.startsWith('enterprise-gateway:') ? 'employeeGateway.logoutHint'
    : user.oauthProvider?.startsWith('enterprise-saml:') ? 'employeeSaml.logoutHint' : undefined
  const queryClient = useQueryClient()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isClickOpen, setIsClickOpen] = useState(false)

  const open = isHovered || isClickOpen

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  useEffect(() => {
    if (!open) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsHovered(false)
        setIsClickOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setIsHovered(false)
      setIsClickOpen(false)
      rootRef.current?.querySelector('button')?.focus()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    return () => {
      clearCloseTimer()
    }
  }, [])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    let redirectTo = withBasePath('/login')
    try {
      redirectTo = await authApi.logoutWithProvider() ?? redirectTo
    } catch (error) {
      console.error('Logout failed:', error)
      setIsLoggingOut(false)
      handleApiError(error)
      return
    }
    clearSessionScopedQueries(queryClient)
    queryClient.setQueryData(['auth', 'me'], null)
    window.location.href = redirectTo
  }

  const closeMenu = () => {
    clearCloseTimer()
    setIsHovered(false)
    setIsClickOpen(false)
  }

  const handleMouseEnter = () => {
    clearCloseTimer()
    setIsHovered(true)
  }

  const handleMouseLeave = () => {
    clearCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false)
      closeTimerRef.current = null
    }, 120)
  }

  const menuItemClassName =
    'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground'

  return (
    <div
      ref={rootRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button data-analytics-id="navigation.account.toggle"
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={user.displayName}
        className={cn('flex items-center gap-3 text-foreground hover:opacity-80 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md', triggerClassName)}
        onClick={() => setIsClickOpen((current) => !current)}
      >
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            loading="lazy"
            className="w-8 h-8 rounded-full border border-border/60"
          />
        ) : (
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-accent text-sm font-semibold text-accent-foreground flex-shrink-0">
            {user.displayName?.charAt(0) ?? '?'}
          </span>
        )}
        <span className="sr-only">
          {user.displayName}
        </span>
      </button>
      {open ? (
        <div
          className="absolute right-0 top-full z-50 w-48 pt-2"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div
            role="menu"
            className="overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          >
            <Link data-analytics-id="account.profile.open" to="/settings/profile" className={menuItemClassName} onClick={closeMenu}>
              <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('user.menu.profile')}
            </Link>
            <Link data-analytics-id="navigation.owned.skills" to="/dashboard/skills" className={menuItemClassName} onClick={closeMenu}>
              <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('user.menu.mySkills')}
            </Link>
            {user.skillHandoverEnabled === true ? (
              <Link data-analytics-id="navigation.handover.open" to="/dashboard/handover" className={menuItemClassName} onClick={closeMenu}>
                {t('handover.requestsTitle')}
              </Link>
            ) : null}
            <Link data-analytics-id="navigation.owned.suites" to="/dashboard/suites" className={menuItemClassName} onClick={closeMenu}>
              <Boxes className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('user.menu.mySuites')}
            </Link>
            <Link data-analytics-id="navigation.dashboard.open" to="/dashboard" className={menuItemClassName} onClick={closeMenu}>
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('user.menu.dashboard')}
            </Link>
            <div className="-mx-1 my-1 h-px bg-muted" />
            <button data-analytics-id="auth.logout.request"
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              aria-describedby={logoutHint ? logoutHintId : undefined}
              className={cn(menuItemClassName, 'text-destructive')}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('user.menu.logout')}
            </button>
            {logoutHint ? (
              <p id={logoutHintId} className="break-words px-2 pb-2 text-xs text-muted-foreground">{t(logoutHint)}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
