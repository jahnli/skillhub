import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Building2, MoreHorizontal, LogIn, Eye, EyeOff } from 'lucide-react'
import { authApi, getEnterpriseCasRuntimeConfig, getEnterpriseLdapRuntimeConfig, getEnterpriseOidcRuntimeConfig, getEnterpriseSamlRuntimeConfig, getEnterpriseGatewayRuntimeConfig, getSessionBootstrapRuntimeConfig } from '@/api/client'
import { AuthShell } from '@/features/auth/auth-shell'
import { clearOAuthFailure, readOAuthFailure } from '@/features/auth/oauth-login-failure'
import { AuthMethodButtonList } from '@/features/auth/login-button'
import { SessionBootstrapEntry } from '@/features/auth/session-bootstrap-entry'
import { EnterpriseLoginEntry } from '@/features/auth/enterprise-login-entry'
import { clearEnterpriseLoginRecovery, getEnterpriseLoginRecovery, validateEnterpriseReturnTo, type LoginSearch } from '@/features/auth/enterprise-login-recovery'
import { useAuth } from '@/features/auth/use-auth'
import { useAuthMethods } from '@/features/auth/use-auth-methods'
import { useLocalAuthCapabilities } from '@/features/auth/use-local-auth-capabilities'
import { usePasswordLogin } from '@/features/auth/use-password-login'
import { Button, buttonVariants } from '@/shared/ui/button'
import styles from '@/features/auth/login-actions.module.css'
import { clearSessionScopedQueries } from '@/features/notification/notification-session'
import { Input } from '@/shared/ui/input'
import { resolveAuthReturnTo } from '@/shared/lib/auth-route'
import { withBasePath } from '@/shared/lib/base-path'
import { resumeCasdoorSilentLogin } from '@/shared/lib/casdoor-silent-preference'
import { useCopyToClipboard } from '@/shared/lib/clipboard'

/**
 * Authentication entry page.
 *
 * It combines password login, OAuth entry points, and optional session-bootstrap support while
 * preserving the route the user originally intended to visit.
 */
export function LoginPage() {
  const search = useSearch({ from: '/login' })
  const scope = JSON.stringify([search.organization, search.returnTo, search.reason, search.oauthFailure, search.enterpriseError, search.enterpriseRequestId, search.enterpriseResume])
  return <LoginEntry key={scope} search={search} />
}

function LoginEntry({ search }: { search: LoginSearch }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const loginMutation = usePasswordLogin()
  const [oauthMessage] = useState(() => search.oauthFailure && readOAuthFailure(search.oauthFailure))
  useEffect(() => {
    if (search.oauthFailure) clearOAuthFailure(search.oauthFailure)
  }, [search.oauthFailure])
  const bootstrapConfig = getSessionBootstrapRuntimeConfig()
  const enterpriseOidcConfig = getEnterpriseOidcRuntimeConfig()
  const enterpriseLdapEnabled = getEnterpriseLdapRuntimeConfig().enabled
  const enterpriseCasEnabled = getEnterpriseCasRuntimeConfig().enabled
  const enterpriseSamlEnabled = getEnterpriseSamlRuntimeConfig().enabled
  const enterpriseGatewayEnabled = getEnterpriseGatewayRuntimeConfig().enabled
  const enterpriseEnabled = enterpriseOidcConfig.enabled || enterpriseLdapEnabled || enterpriseCasEnabled || enterpriseSamlEnabled || enterpriseGatewayEnabled
  const enterpriseUnavailable = search.enterpriseError === 'unavailable'
  const enterpriseCancelled = search.enterpriseResume === 'cancelled'
  const recovering = enterpriseUnavailable || enterpriseCancelled
  const [recovery] = useState(() => recovering ? getEnterpriseLoginRecovery() : undefined)
  const organization = recovering ? recovery?.organization : search.organization
  const organizationEntry = Boolean(organization) || recovering || search.reason === 'enterpriseDiscovery'
  const [resolvedOrganization, setResolvedOrganization] = useState<{ displayName?: string; slug: string; loginPolicyState?: string } | undefined>(
    () => organization ? { slug: organization } : undefined,
  )
  const organizationFirst = organizationEntry || search.reason === 'skillAccess'
  const returnTo = recovering ? recovery?.returnTo ?? '/'
    : organizationFirst ? validateEnterpriseReturnTo(search.returnTo) ?? '/' : resolveAuthReturnTo(search.returnTo)
  const enterpriseReturnTo = validateEnterpriseReturnTo(returnTo) ?? '/'
  const { user, isLoading: sessionLoading, error: sessionError } = useAuth(organizationEntry)
  const [reauthenticateOidc, setReauthenticateOidc] = useState(false)
  const [copiedRequestId, copyRequestId] = useCopyToClipboard()
  const signOut = useMutation({
    mutationFn: authApi.logout,
    retry: false,
    meta: { skipGlobalErrorHandler: true },
    onSuccess: async () => {
      clearEnterpriseLoginRecovery()
      await queryClient.cancelQueries({ queryKey: ['auth', 'me'] })
      clearSessionScopedQueries(queryClient)
      queryClient.setQueryData(['auth', 'me'], null)
      setReauthenticateOidc(true)
    },
  })
  const requiresSignOut = organizationEntry && Boolean(user)
  const showSignInMethods = !organizationEntry || (!sessionLoading && !sessionError && !requiresSignOut)

  useEffect(() => {
    if (recovering) return
    const previous = getEnterpriseLoginRecovery()
    if (previous && (previous.organization !== organization || previous.returnTo !== enterpriseReturnTo)) {
      clearEnterpriseLoginRecovery()
    }
  }, [organization, enterpriseReturnTo, recovering])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showAlternatives, setShowAlternatives] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ username?: string, password?: string }>({})
  const {
    data: authMethods, isLoading: authMethodsLoading, isError: authMethodsError,
    isFetching: authMethodsFetching, refetch: refetchAuthMethods,
  } = useAuthMethods(returnTo)
  const {
    data: localCapabilities, isLoading: localCapabilitiesLoading, isError: localCapabilitiesError,
    isFetching: localCapabilitiesFetching, refetch: refetchLocalCapabilities,
  } = useLocalAuthCapabilities()
  const passwordEnabled = localCapabilities?.passwordLoginEnabled
    ?? (localCapabilitiesError && !authMethodsError && authMethods?.some((method) => method.methodType === 'PASSWORD') === true)
  const organizationRequiresEnterprise = organizationEntry && resolvedOrganization?.loginPolicyState === 'REQUIRED'
  const disabledMessage = search.reason === 'accountDisabled' ? t('error.auth.local.accountDisabled') : null
  const bootstrapMethod = authMethods?.find((method) => method.methodType === 'SESSION_BOOTSTRAP')
  const externalMethods = (authMethods ?? []).filter((method) => method.methodType === 'OAUTH_REDIRECT')
  const primaryOAuth = bootstrapConfig.enabled ? undefined : externalMethods.find((method) =>
    ['oidc', 'casdoor', 'enterprise-sso'].includes(method.provider.toLowerCase()),
  )
  const otherProviders = externalMethods.filter((method) => method !== primaryOAuth)
  const hasOrganizationMethod = bootstrapConfig.enabled || enterpriseEnabled || !!primaryOAuth
  const hasExternalMethods = externalMethods.length > 0
  const canSwitch = !organizationEntry && hasOrganizationMethod && (!!passwordEnabled || otherProviders.length > 0)
  const showGroup = hasOrganizationMethod && (organizationEntry || !(canSwitch && showAlternatives))
  const noLoginMethod = !passwordEnabled && !hasOrganizationMethod && !hasExternalMethods
  const configUnavailable = noLoginMethod && (localCapabilitiesError || authMethodsError)
    && !localCapabilitiesLoading && !authMethodsLoading

  function retryLoginConfig() {
    if (localCapabilitiesError) void refetchLocalCapabilities()
    if (authMethodsError) void refetchAuthMethods()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedUsername = username.trim()
    const nextFieldErrors: { username?: string, password?: string } = {}

    if (!trimmedUsername) {
      nextFieldErrors.username = t('login.usernameRequired')
    }
    if (!password) {
      nextFieldErrors.password = t('login.passwordRequired')
    }
    if (nextFieldErrors.username || nextFieldErrors.password) {
      setFieldErrors(nextFieldErrors)
      return
    }

    setFieldErrors({})
    try {
      await loginMutation.mutateAsync({ username: trimmedUsername, password })
      resumeCasdoorSilentLogin()
      clearEnterpriseLoginRecovery()
      await navigate({ to: returnTo })
    } catch {
      // mutation state drives the error UI
    }
  }

  const organizationDisplayName = resolvedOrganization?.displayName || resolvedOrganization?.slug
  return (
    <AuthShell organizationMode={organizationEntry} organization={resolvedOrganization}>
      <div className="flex flex-col gap-6">
        <div className="space-y-3">
          <h1 className="break-words text-[34px] font-normal leading-tight tracking-tight text-foreground sm:text-[38px]">
            {organizationEntry
              ? organizationDisplayName ? t('login.organizationSignInTitle', { organization: organizationDisplayName }) : t('login.tabEnterprise')
              : t('login.eyebrow')}
          </h1>
          {!organizationEntry ? <p className="text-lg leading-relaxed text-muted-foreground">
            {t('login.title')}
          </p> : null}
        </div>

        {search.oauthFailure ? (
          <div role="alert" className="space-y-1 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-foreground [overflow-wrap:anywhere]">
            <p className="font-semibold">{t('login.oauthFailed')}</p>
            <p>{oauthMessage || t('login.oauthRetry')}</p>
          </div>
        ) : null}
        {disabledMessage ? (
          <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {disabledMessage}
          </div>
        ) : null}
        {enterpriseUnavailable ? (
          <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
            <p role="alert">{t('login.enterpriseSignInUnavailable')}</p>
            {search.enterpriseRequestId ? (
              <div className="flex flex-wrap items-center gap-2">
                <p role="status" className="text-xs text-muted-foreground">
                  {t('login.enterpriseSignInRequestId', { requestId: search.enterpriseRequestId })}
                </p>
                <Button type="button" size="sm" variant="outline" onClick={() => copyRequestId(search.enterpriseRequestId ?? '')}>
                  {copiedRequestId ? t('organizationSetupLinks.copied') : t('organizationSetupLinks.copy')}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {reauthenticateOidc ? (
          <p role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
            {t('login.organizationSignOutIdpHint')}
          </p>
        ) : null}
        {enterpriseCancelled ? (
          <p role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
            {t('login.enterpriseSignInCancelled')}
          </p>
        ) : null}
        {organizationEntry && !enterpriseEnabled && !enterpriseUnavailable ? (
          <p role="status" className="text-sm text-muted-foreground">{t('login.organizationLinkUnavailable')}</p>
        ) : null}
        {organizationEntry && sessionLoading ? <p className="text-sm text-muted-foreground"><LoadingIndicator label={t('common.loading')} /></p> : null}
        {organizationEntry && sessionError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">{t('login.organizationSessionUnavailable')}</p>
            <Button type="button" variant="outline" onClick={() => void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })}>
              {t('login.retryConfig')}
            </Button>
          </div>
        ) : null}
        {requiresSignOut && user ? (
          <section className="space-y-3 rounded-lg border border-border p-4">
            <h2 className="text-base font-semibold [overflow-wrap:anywhere]" dir="auto">
              {t('login.organizationCurrentSession', { account: user.displayName || user.userId })}
            </h2>
            <p className="text-sm text-muted-foreground">{t('login.organizationSessionChoice')}</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" aria-busy={signOut.isPending}>
              <Button type="button" size="lg" className="h-auto min-h-11 whitespace-normal text-center" disabled={signOut.isPending}
                onClick={() => {
                  clearEnterpriseLoginRecovery()
                  window.location.assign(withBasePath(returnTo))
                }}>
                {t('login.organizationContinueSession')}
              </Button>
              <Button type="button" size="lg" variant="outline" className="h-auto min-h-11 whitespace-normal text-center" disabled={signOut.isPending}
                onClick={() => signOut.mutate()}>
                {t(signOut.isPending ? 'login.organizationSigningOut' : 'login.organizationSignOutAndSwitch')}
              </Button>
            </div>
            {signOut.isError ? <p role="alert" className="text-sm text-destructive">{t('login.organizationSignOutFailed')}</p> : null}
          </section>
        ) : null}

        {organizationRequiresEnterprise ? (
          <p role="status" className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">
            {t('login.organizationEnterpriseRequired')}
          </p>
        ) : null}
        {showSignInMethods && !organizationEntry && bootstrapConfig.enabled && (
          <div hidden={!showGroup}>
            <SessionBootstrapEntry
              methodDisplayName={bootstrapMethod?.displayName}
              onAuthenticated={() => {
                clearEnterpriseLoginRecovery()
                return navigate({ to: returnTo })
              }}
              compact
            />
          </div>
        )}
        {enterpriseEnabled && (!organizationEntry || (!sessionLoading && !sessionError)) && (
          <div hidden={!showGroup && !requiresSignOut}>
            <EnterpriseLoginEntry returnTo={enterpriseReturnTo} oidcEnabled={enterpriseOidcConfig.enabled}
              ldapEnabled={enterpriseLdapEnabled} casEnabled={enterpriseCasEnabled} samlEnabled={enterpriseSamlEnabled} gatewayEnabled={enterpriseGatewayEnabled} organization={organization}
              requiresSignOut={requiresSignOut || signOut.isPending} reauthenticateOidc={reauthenticateOidc}
              active={showGroup || requiresSignOut}
              onOrganizationResolved={organizationEntry ? setResolvedOrganization : undefined} />
          </div>
        )}
        {showSignInMethods && !organizationEntry && primaryOAuth && showGroup && (
          <a data-analytics-id="auth.oauth.request" href={withBasePath(primaryOAuth.actionUrl)}
            onClick={() => resumeCasdoorSilentLogin()}
            className={buttonVariants({ className: styles.groupButton })}>
            <Building2 aria-hidden="true" size={17} />
            {t('login.groupAccount')}
          </a>
        )}

        {showSignInMethods && !organizationRequiresEnterprise && passwordEnabled && !showGroup && !authMethodsLoading ? <div>
        <form data-analytics-id="auth.login.submit" className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="username">{t('login.username')}</label>
                  <Input
                    id="username"
                    autoComplete="username"
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value)
                      if (fieldErrors.username) {
                        setFieldErrors((current) => ({ ...current, username: undefined }))
                      }
                    }}
                    placeholder={t('login.usernamePlaceholder')}
                    aria-invalid={fieldErrors.username ? 'true' : 'false'}
                  />
                {fieldErrors.username ? (
                  <p className="text-sm text-destructive">{fieldErrors.username}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="password">{t('login.password')}</label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      if (fieldErrors.password) {
                        setFieldErrors((current) => ({ ...current, password: undefined }))
                      }
                    }}
                    placeholder={t('login.passwordPlaceholder')}
                    className="pr-10"
                    aria-invalid={fieldErrors.password ? 'true' : 'false'}
                  />
                  <button data-analytics-id="auth.password.visibility"
                    type="button"
                    aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-[var(--control-radius)] text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="text-sm text-destructive">{fieldErrors.password}</p>
                ) : null}
              </div>
              {loginMutation.error ? (
                <p className="text-sm text-destructive">{loginMutation.error.message}</p>
              ) : null}
              <Button className="w-full" disabled={loginMutation.isPending} type="submit">
                <LogIn aria-hidden="true" className="h-4 w-4" />
                {loginMutation.isPending ? t('login.submitting') : t('login.submit')}
              </Button>
        </form>
        </div> : null}

        {showSignInMethods && configUnavailable ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 p-3">
            <p role="alert" className="text-sm text-foreground">{t('login.configUnavailable')}</p>
            <Button type="button" variant="outline" size="sm" disabled={authMethodsFetching || localCapabilitiesFetching}
              onClick={retryLoginConfig}>
              {t('login.retryConfig')}
            </Button>
          </div>
        ) : null}
        {showSignInMethods && localCapabilities && noLoginMethod && !configUnavailable && !authMethodsLoading ? (
          <p className="text-sm text-muted-foreground">{t('systemConfig.passwordDisabled')}</p>
        ) : null}

        {showSignInMethods && !organizationRequiresEnterprise && !showGroup && (authMethodsLoading || otherProviders.length > 0) && (
          <section className="space-y-3" aria-label={t('login.otherMethods')}>
            {passwordEnabled && <div className={styles.divider}>{t('login.or')}</div>}
            <AuthMethodButtonList methods={otherProviders} isLoading={authMethodsLoading} compact layout="stack" />
          </section>
        )}

        {canSwitch && (
          <div className="space-y-3">
            <div className={styles.divider}>{t('login.or')}</div>
            <Button type="button" variant="outline" className={styles.switchButton}
              data-analytics-id={showGroup ? 'auth.personal.select' : 'auth.enterprise.select'}
              onClick={() => setShowAlternatives(showGroup)}>
              {showGroup ? <MoreHorizontal aria-hidden="true" size={16} /> : <Building2 aria-hidden="true" size={16} />}
              {t(showGroup ? 'login.useOtherMethods' : 'login.groupAccount')}
            </Button>
          </div>
        )}
      </div>
    </AuthShell>
  )
}
