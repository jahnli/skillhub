import { PRODUCT_NAME } from '@/shared/lib/brand'
import type React from 'react'
import { ArrowLeft, Building2, Globe2, LockKeyhole, Users } from 'lucide-react'
import { withBasePath } from '@/shared/lib/base-path'
import { useTranslation } from 'react-i18next'
import { useSitePresentation } from '@/shared/hooks/use-site-presentation'
import { BrandMark } from '@/shared/components/brand-mark'
import { cn } from '@/shared/lib/utils'
import { AuthAssetArtwork } from './auth-asset-artwork'
import styles from './auth-shell.module.css'

export interface AuthShellOrganization {
  displayName?: string
  slug?: string
}

interface AuthShellProps {
  children: React.ReactNode
  className?: string
  organizationMode?: boolean
  organization?: AuthShellOrganization
}

/** Show organization context for enterprise sign-in and the workspace for general sign-in. */
export function AuthShell({ children, className, organizationMode = false, organization }: AuthShellProps) {
  const { t } = useTranslation()
  const { settings } = useSitePresentation()
  const siteName = settings.siteName ?? PRODUCT_NAME

  if (organizationMode) {
    const organizationName = organization?.displayName || organization?.slug || t('authShell.organizationSignIn')
    const initial = Array.from(organizationName.trim())[0]?.toUpperCase() || '企'
    return (
      <section className={cn('relative w-full', className)}>
        <a data-analytics-id="navigation.home.open"
          href={withBasePath('/')}
          className="absolute left-5 top-5 z-20 inline-flex items-center gap-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 xl:hidden"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          {t('authShell.backHome')}
        </a>
        <div className="grid min-h-svh w-full bg-background xl:grid-cols-[46fr_54fr]">
          <aside className="sticky top-0 hidden h-svh overflow-hidden bg-zinc-950 text-zinc-50 xl:block">
            <a data-analytics-id="navigation.home.open"
              href={withBasePath('/')}
              className="absolute left-12 top-10 z-20 inline-flex items-center gap-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current 2xl:left-16"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {t('authShell.backHome')}
            </a>
            <div className="relative z-10 px-12 pt-28 2xl:px-16">
              <div className="flex items-center gap-3">
                <BrandMark className="h-8 w-8" alt="" />
                <span className="min-w-0 break-words text-lg font-semibold tracking-tight">{siteName}</span>
              </div>
              <span className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-zinc-300">
                <Building2 className="size-3.5" aria-hidden="true" />
                {t('authShell.organizationBadge')}
              </span>
              <div className="mt-5 grid size-16 place-items-center rounded-2xl bg-zinc-50 text-2xl font-semibold text-zinc-950" aria-hidden="true">
                {initial}
              </div>
              <h2 className="mt-5 break-words text-4xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">{organizationName}</h2>
              {organization?.slug ? (
                <p className="mt-2 text-sm text-zinc-400">
                  {t('authShell.organizationIdentifier')}: <span className="font-mono">{organization.slug}</span>
                </p>
              ) : null}
              <p className="mt-4 max-w-[380px] text-sm leading-6 text-zinc-400">{t('authShell.organizationDescription')}</p>
              <ul className="mt-8 space-y-3 text-sm text-zinc-300">
                <li className="flex items-center gap-2.5">
                  <Users className="size-4 shrink-0 text-zinc-500" aria-hidden="true" />
                  {t('authShell.memberOnly')}
                </li>
                <li className="flex items-center gap-2.5">
                  <LockKeyhole className="size-4 shrink-0 text-zinc-500" aria-hidden="true" />
                  {t('authShell.adminManaged')}
                </li>
                <li className="flex items-center gap-2.5">
                  <Globe2 className="size-4 shrink-0 text-zinc-500" aria-hidden="true" />
                  {t('authShell.organizationWorkspace')}
                </li>
              </ul>
            </div>
            <p className="absolute bottom-9 left-12 z-10 max-w-[420px] whitespace-pre-line text-xs leading-5 text-zinc-500 2xl:left-16">{t('authShell.help')}</p>
          </aside>

          <div className="flex min-h-svh min-w-0 items-start justify-center px-5 pb-8 pt-16 sm:px-10 xl:px-12 xl:py-24">
            <div className="w-full max-w-[500px]">
              <div className="mb-6 flex items-center gap-3 xl:hidden">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-base font-semibold text-primary-foreground" aria-hidden="true">
                  {initial}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{t('authShell.organizationBadge')}</p>
                  <h2 className="break-words text-lg font-semibold [overflow-wrap:anywhere]">{organizationName}</h2>
                  {organization?.slug ? <p className="text-xs text-muted-foreground">{organization.slug}</p> : null}
                </div>
              </div>
              {children}
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={cn('relative w-full', className)}>
      <div className={cn('grid min-h-svh w-full bg-background', styles.workspace)}>
        <aside className={styles.brand}>
          <div className={styles.logo}>
            <BrandMark className="h-8 w-8 shrink-0" alt="" />
            <span className="min-w-0 break-words text-base font-normal tracking-tight sm:text-lg">{siteName}</span>
          </div>
          <div className={styles.hero}>
            <div className={styles.copy}>
              <h2 className={styles.title}>
                {t('authShell.heroTitle').split('\n').map((line, index) => (
                  <span key={index} className={index > 0 ? styles.titleContinuation : undefined}>{line}</span>
                ))}
              </h2>
            </div>
            <AuthAssetArtwork className={styles.artwork} />
          </div>
        </aside>

        <div className={styles.main}>
          <div className={styles.accent} aria-hidden="true" />
          <div className="w-full max-w-[500px]">
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
