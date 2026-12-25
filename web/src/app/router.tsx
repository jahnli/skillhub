import { createRouter, createRoute, createRootRoute, defaultParseSearch, defaultStringifySearch, redirect } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Layout } from './layout'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { parseOAuthFailure } from '@/features/auth/oauth-login-failure'
import { createLazyRouteComponent, createRoleProtectedRouteComponent } from './lazy-route-component'
import { getCurrentUser, type GithubSyncRepositoryQuery, type GithubSyncRunQuery } from '@/api/client'
import { RouteError } from '@/shared/components/route-error'
import { createRedirectAuthenticated, createRequireAuth, isSafeAuthReturnTo } from '@/shared/lib/auth-route'
import { captureInvitationFragment } from '@/shared/lib/namespace-invitation'
import { validateReviewSearch } from '@/features/review/review-route-search'
import { legacyGithubMarketSearch, validateMarketSearch } from '@/features/search/market-route-search'
import { parseEnterpriseRequestId, parseOrganizationSlug, type LoginSearch } from '@/features/auth/enterprise-login-recovery'
import { tryCasdoorSilentLogin } from '@/features/auth/casdoor-silent-login'

/**
 * Central route registry for the AI Asset web app.
 *
 * This file keeps route declarations, auth redirects, role-based wrappers, and search-param
 * normalization in one place so route behavior remains explicit.
 */
// Capture original URL before TanStack Router rewrites it
const ORIGINAL_URL_SEARCH = typeof window !== 'undefined' ? window.location.search : ''
captureInvitationFragment()

function toOptionalNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value)) return Number(value)
  return undefined
}

// Export for use in cli-auth page
export { ORIGINAL_URL_SEARCH }

function allowedSearchValue<T extends string>(value: unknown, options: readonly T[]): T | undefined {
  return typeof value === 'string' && options.some((option) => option === value) ? value as T : undefined
}

const FeaturedPage = createLazyRouteComponent(() => import('@/pages/recommendations'), 'FeaturedPage')
const RecommendationTopicPage = createLazyRouteComponent(() => import('@/pages/recommendations'), 'RecommendationTopicPage')
const LandingPage = createLazyRouteComponent(() => import('@/pages/landing'), 'LandingPage')
const HomePage = createLazyRouteComponent(() => import('@/pages/home'), 'HomePage')
const LoginPage = createLazyRouteComponent(() => import('@/pages/login'), 'LoginPage')
const OrganizationLoginConfirmationPage = createLazyRouteComponent(() => import('@/pages/organization-login-confirmation'), 'OrganizationLoginConfirmationPage')
const EnterpriseSetupPage = createLazyRouteComponent(() => import('@/pages/enterprise-setup'), 'EnterpriseSetupPage')
const DeviceAuthPage = createLazyRouteComponent(() => import('@/pages/device'), 'DeviceAuthPage')
const ResetPasswordPage = createLazyRouteComponent(() => import('@/pages/reset-password'), 'ResetPasswordPage')
const PrivacyPolicyPage = createLazyRouteComponent(() => import('@/pages/privacy'), 'PrivacyPolicyPage')
const SearchPage = createLazyRouteComponent(() => import('@/pages/search'), 'SearchPage')
const SuitesPage = createLazyRouteComponent(() => import('@/pages/suites'), 'SuitesPage')
const SuiteDetailPage = createLazyRouteComponent(() => import('@/pages/suite-detail'), 'SuiteDetailPage')
const TermsOfServicePage = createLazyRouteComponent(() => import('@/pages/terms'), 'TermsOfServicePage')
const NamespacePage = createLazyRouteComponent(() => import('@/pages/namespace'), 'NamespacePage')
const JoinPage = createLazyRouteComponent(() => import('@/pages/join'), 'JoinPage')
const SkillDetailPage = createLazyRouteComponent(() => import('@/pages/skill-detail'), 'SkillDetailPage')
const SkillVersionComparePage = createLazyRouteComponent(() => import('@/pages/skill-version-compare'), 'SkillVersionComparePage')

const DashboardPage = createLazyRouteComponent(() => import('@/pages/dashboard'), 'DashboardPage')
const MySkillsPage = createLazyRouteComponent(() => import('@/pages/dashboard/my-skills'), 'MySkillsPage')
const HandoverRequestsPage = createLazyRouteComponent(() => import('@/pages/dashboard/handover-requests'), 'HandoverRequestsPage')
const PublishPage = createLazyRouteComponent(() => import('@/pages/dashboard/publish'), 'PublishPage')
const SuiteCreatePage = createLazyRouteComponent(
  () => import('@/pages/dashboard/suite-editor'),
  'SuiteCreatePage',
)
const SuiteEditPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/suite-editor'),
  'SuiteEditPage',
)
const SuiteVersionCreatePage = createLazyRouteComponent(
  () => import('@/pages/dashboard/suite-editor'),
  'SuiteVersionCreatePage',
)
const MySuitesPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/my-suites'),
  'MySuitesPage',
)
const SuitePublishingTaskPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/suite-publishing-task'),
  'SuitePublishingTaskPage',
)
const SuiteManagementPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/suite-management'),
  'SuiteManagementPage',
)
const MyNamespacesPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/my-namespaces'),
  'MyNamespacesPage',
)
const NamespaceManagementPage = createLazyRouteComponent(() => import('@/pages/dashboard/namespace-management'), 'NamespaceManagementPage')
const NamespaceSettingsPage = createLazyRouteComponent(() => import('@/pages/dashboard/namespace-settings'), 'NamespaceSettingsPage')

const OrganizationsPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/organizations'), 'OrganizationsPage',
)
const OrganizationMembersPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/organizations'), 'OrganizationMembersPage',
)
const NamespaceMembersPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/namespace-members'),
  'NamespaceMembersPage',
)
const NamespaceReviewsPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/namespace-reviews'),
  'NamespaceReviewsPage',
)
const NamespaceGithubSourcesPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/namespace-github-sources'), 'NamespaceGithubSourcesPage',
)
const NamespaceReviewDetailPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/review-detail'),
  'NamespaceReviewDetailPage',
)
const GovernancePage = createLazyRouteComponent(() => import('@/pages/dashboard/governance'), 'GovernancePage')
const GithubSyncPage = createRoleProtectedRouteComponent(
  () => import('@/pages/dashboard/github-sync'), 'GithubSyncPage', ['SUPER_ADMIN'],
)
const ReviewsPage = createLazyRouteComponent(() => import('@/pages/dashboard/reviews'), 'ReviewsPage')
const RepositoryReviewPage = createLazyRouteComponent(() => import('@/pages/dashboard/repository-review'), 'RepositoryReviewPage')
const ReviewProgressPage = createLazyRouteComponent(
  () => import('@/pages/dashboard/review-progress'),
  'ReviewProgressPage',
)
const ReportsPage = createRoleProtectedRouteComponent(
  () => import('@/pages/dashboard/reports'),
  'ReportsPage',
  ['SKILL_ADMIN', 'SUPER_ADMIN'],
)
const ReviewDetailPage = createLazyRouteComponent(() => import('@/pages/dashboard/review-detail'), 'ReviewDetailPage')
const PromotionsPage = createRoleProtectedRouteComponent(
  () => import('@/pages/dashboard/promotions'),
  'PromotionsPage',
  ['SKILL_ADMIN', 'SUPER_ADMIN'],
)
const MyStarsPage = createLazyRouteComponent(() => import('@/pages/dashboard/stars'), 'MyStarsPage')
const MySubscriptionsPage = createLazyRouteComponent(() => import('@/pages/dashboard/subscriptions'), 'MySubscriptionsPage')
const NotificationsPage = createLazyRouteComponent(() => import('@/pages/notifications'), 'NotificationsPage')
const TokensPage = createLazyRouteComponent(() => import('@/pages/dashboard/tokens'), 'TokensPage')
const CliAuthPage = createLazyRouteComponent(() => import('@/pages/cli-auth'), 'CliAuthPage')
const AccountSettingsPage = createLazyRouteComponent(
  () => import('@/pages/settings/accounts'), 'AccountSettingsPage',
)
const SecuritySettingsPage = createLazyRouteComponent(
  () => import('@/pages/settings/security'),
  'SecuritySettingsPage',
)
const ProfileSettingsPage = createLazyRouteComponent(
  () => import('@/pages/settings/profile'),
  'ProfileSettingsPage',
)
const NotificationSettingsPage = createLazyRouteComponent(
  () => import('@/pages/settings/notification-settings'),
  'NotificationSettingsPage',
)
const SkillOverviewPage = createLazyRouteComponent(
  () => import('@/pages/admin/skill-overview'),
  'SkillOverviewPage',
)
const AdminUsersPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/users'),
  'AdminUsersPage',
  ['USER_ADMIN', 'SUPER_ADMIN'],
)
const AuditLogPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/audit-log'),
  'AuditLogPage',
  ['AUDITOR', 'SUPER_ADMIN'],
)
const AdminLabelsPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/labels'),
  'AdminLabelsPage',
  ['SUPER_ADMIN'],
)
const SystemConfigPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/system-config'),
  'SystemConfigPage',
  ['SUPER_ADMIN'],
)
const AdminNamespaceEnrollmentPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/namespace-enrollment'),
  'AdminNamespaceEnrollmentPage',
  ['SUPER_ADMIN'],
)
const AdminOrganizationLoginPolicyPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/organization-login-policy'),
  'AdminOrganizationLoginPolicyPage',
  ['SUPER_ADMIN'],
)
const AdminNamespacesPage = createRoleProtectedRouteComponent(
  () => import('@/pages/admin/namespaces'),
  'AdminNamespacesPage',
  ['SUPER_ADMIN'],
)

function DefaultNotFound() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      Not Found
    </div>
  )
}

function SessionPending() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
      <LoadingIndicator label={t('login.checkingSession')} />
      <span aria-hidden="true">{t('login.checkingSession')}</span>
    </div>
  )
}

const rootRoute = createRootRoute({
  pendingComponent: SessionPending,
  pendingMs: 300,
  pendingMinMs: 0,
  beforeLoad: async ({ location }) => {
    await tryCasdoorSilentLogin(location.href)
  },
  component: Layout,
  notFoundComponent: DefaultNotFound,
  errorComponent: RouteError,
})

const requireAuth = createRequireAuth(getCurrentUser)
const requireJoinAuth = createRequireAuth(getCurrentUser, '/join')
const redirectAuthenticated = createRedirectAuthenticated(getCurrentUser)

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: LandingPage,
})

const skillsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'skills',
  component: HomePage,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'login',
  beforeLoad: (context) => {
    if (context.search.oauthFailure) return
    const { organization, enterpriseError, enterpriseResume, reason } = context.search
    if (!organization && !enterpriseError && !enterpriseResume && reason !== 'enterpriseDiscovery') return redirectAuthenticated(context)
  },
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    returnTo: isSafeAuthReturnTo(search.returnTo) ? search.returnTo : undefined,
    reason: typeof search.reason === 'string' ? search.reason : undefined,
    oauthFailure: parseOAuthFailure(search.oauthFailure),
    organization: parseOrganizationSlug(search.organization),
    enterpriseError: search.enterpriseError === 'unavailable' ? 'unavailable' : undefined,
    enterpriseRequestId: parseEnterpriseRequestId(search.enterpriseRequestId),
    enterpriseResume: search.enterpriseResume === 'cancelled' ? 'cancelled' : undefined,
  }),
  component: LoginPage,
})

const organizationLoginConfirmationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'login/organization-confirmation',
  validateSearch: (search: Record<string, unknown>) => ({
    attempt: typeof search.attempt === 'string' && /^(?:[abcdl]|saml_|gateway_)[A-Za-z0-9_-]{43}$/.test(search.attempt)
      ? search.attempt
      : undefined,
  }),
  component: OrganizationLoginConfirmationPage,
})

const enterpriseSetupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'enterprise-setup',
  validateSearch: (search: Record<string, unknown>): { token?: string } => ({
    token: typeof search.token === 'string' && search.token ? search.token : undefined,
  }),
  component: EnterpriseSetupPage,
})

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'reset-password',
  component: ResetPasswordPage,
})

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'privacy',
  component: PrivacyPolicyPage,
})

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'search',
  component: SearchPage,
  validateSearch: validateMarketSearch,
})

const githubSkillsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'github',
  validateSearch: legacyGithubMarketSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/search', search, replace: true })
  },
})

const suitesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'suites',
  component: SuitesPage,
})

const suiteDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/suite/$namespace/$slug',
  validateSearch: (search: Record<string, unknown>): { version?: string } => ({
    version: typeof search.version === 'string' && search.version ? search.version : undefined,
  }),
  component: SuiteDetailPage,
})

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'terms',
  component: TermsOfServicePage,
})

const namespaceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/space/$namespace',
  beforeLoad: requireAuth,
  component: NamespacePage,
})

const joinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'join',
  beforeLoad: requireJoinAuth,
  component: JoinPage,
})

const skillDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/space/$namespace/$slug',
  validateSearch: (search: Record<string, unknown>): { returnTo?: string; version?: string; skillId?: number } => ({
    returnTo: typeof search.returnTo === 'string' && search.returnTo.startsWith('/') ? search.returnTo : undefined,
    version: typeof search.version === 'string' && search.version ? search.version : undefined,
    skillId: toOptionalNumber(search.skillId),
  }),
  component: SkillDetailPage,
})

const skillVersionCompareRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/space/$namespace/$slug/compare',
  validateSearch: (search: Record<string, unknown>): { from: string; to: string; skillId?: number } => ({
    from: typeof search.from === 'string' ? search.from : '',
    to: typeof search.to === 'string' ? search.to : '',
    skillId: toOptionalNumber(search.skillId),
  }),
  component: SkillVersionComparePage,
})

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard',
  beforeLoad: requireAuth,
  component: DashboardPage,
})

const dashboardSkillsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/skills',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { page?: number; q?: string; namespace?: string; filter?: string } => ({
    page: typeof search.page === 'number' ? search.page : undefined,
    q: typeof search.q === 'string' && search.q ? search.q : undefined,
    namespace: typeof search.namespace === 'string' && search.namespace ? search.namespace : undefined,
    filter: typeof search.filter === 'string' && search.filter ? search.filter : undefined,
  }),
  component: MySkillsPage,
})

const dashboardHandoverRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/handover',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { tab?: 'sent' } => ({
    tab: search.tab === 'sent' ? 'sent' : undefined,
  }),
  component: HandoverRequestsPage,
})

const dashboardPublishRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/publish',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): {
    namespace?: string
    visibility?: string
    updateName?: string
    updateSkill?: string
    updateSkillId?: number
    resubmitSkill?: string
    resubmitVersion?: string
  } => ({
    namespace: typeof search.namespace === 'string' && search.namespace ? search.namespace : undefined,
    visibility: typeof search.visibility === 'string' && search.visibility ? search.visibility : undefined,
    updateName: typeof search.updateName === 'string' && search.updateName ? search.updateName : undefined,
    updateSkill: typeof search.updateSkill === 'string' && search.updateSkill ? search.updateSkill : undefined,
    updateSkillId: toOptionalNumber(search.updateSkillId),
    resubmitSkill: typeof search.resubmitSkill === 'string' && search.resubmitSkill
      ? search.resubmitSkill
      : undefined,
    resubmitVersion: typeof search.resubmitVersion === 'string' && search.resubmitVersion
      ? search.resubmitVersion
      : undefined,
  }),
  component: PublishPage,
})

const dashboardSuiteCreateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites/new',
  beforeLoad: requireAuth,
  component: SuiteCreatePage,
})

const dashboardSuitesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { tab?: 'suites' | 'publishing' } => ({
    tab: search.tab === 'publishing' ? 'publishing' : undefined,
  }),
  component: MySuitesPage,
})

const dashboardSuiteManagementRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites/$namespace/$slug',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): {
    version?: string
    tab?: 'members' | 'versions' | 'publishing'
  } => ({
    version: typeof search.version === 'string' && search.version ? search.version : undefined,
    tab: search.tab === 'members' || search.tab === 'versions' || search.tab === 'publishing'
      ? search.tab
      : undefined,
  }),
  component: SuiteManagementPage,
})

const dashboardSuitePublishingTaskRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites/publishing/$operationId',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): {
    suiteNamespace?: string
    suiteSlug?: string
    suiteVersion?: string
  } => ({
    suiteNamespace: typeof search.suiteNamespace === 'string' && search.suiteNamespace
      ? search.suiteNamespace
      : undefined,
    suiteSlug: typeof search.suiteSlug === 'string' && search.suiteSlug ? search.suiteSlug : undefined,
    suiteVersion: typeof search.suiteVersion === 'string' && search.suiteVersion ? search.suiteVersion : undefined,
  }),
  component: SuitePublishingTaskPage,
})

const dashboardSuiteEditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites/$namespace/$slug/edit',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { version: string } => ({
    version: typeof search.version === 'string' ? search.version : '',
  }),
  component: SuiteEditPage,
})

const dashboardSuiteVersionCreateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/suites/$namespace/$slug/new-version',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { sourceVersion?: string } => ({
    sourceVersion: typeof search.sourceVersion === 'string' && search.sourceVersion
      ? search.sourceVersion
      : undefined,
  }),
  component: SuiteVersionCreatePage,
})

const dashboardNamespacesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces',
  beforeLoad: requireAuth,
  component: MyNamespacesPage,
})

const dashboardNamespaceManagementRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug',
  beforeLoad: requireAuth,
  component: NamespaceManagementPage,
})

const dashboardNamespaceSettingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug/settings',
  beforeLoad: requireAuth,
  component: NamespaceSettingsPage,
})

type OrganizationLinkStatus = 'linked' | 'restart' | 'unavailable'

function parseOrganizationLinkStatus(value: unknown): OrganizationLinkStatus | undefined {
  return value === 'linked' || value === 'restart' || value === 'unavailable' ? value : undefined
}

type OrganizationListSearch = {
  oidcLink?: OrganizationLinkStatus
  casLink?: OrganizationLinkStatus
  samlLink?: OrganizationLinkStatus
  gatewayLink?: OrganizationLinkStatus
  feishuLink?: OrganizationLinkStatus
  dingtalkLink?: OrganizationLinkStatus
  wecomLink?: OrganizationLinkStatus
  dingtalkTrial?: 'passed' | 'unavailable'
}

const dashboardOrganizationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/organizations',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): OrganizationListSearch => ({
    oidcLink: parseOrganizationLinkStatus(search.oidcLink),
    casLink: parseOrganizationLinkStatus(search.casLink),
    samlLink: parseOrganizationLinkStatus(search.samlLink),
    gatewayLink: parseOrganizationLinkStatus(search.gatewayLink),
    feishuLink: parseOrganizationLinkStatus(search.feishuLink),
    dingtalkLink: parseOrganizationLinkStatus(search.dingtalkLink),
    wecomLink: parseOrganizationLinkStatus(search.wecomLink),
    dingtalkTrial: allowedSearchValue(search.dingtalkTrial, ['passed', 'unavailable']),
  }),
  component: OrganizationsPage,
})

export type OrganizationDetailSearch = {
  section?: 'members' | 'identity' | 'employees' | 'namespace-enrollment'
  view?: 'login' | 'domains' | 'directory' | 'feishu-history' | 'first-login' | 'entitlements'
  membershipId?: string
  mappingId?: string
  runId?: string
  sourceId?: string
  q?: string
  page?: number
  memberPage?: number
  fromMembers?: true
  fromList?: true
  samlConnection?: string
  samlPage?: number
  samlTrial?: 'passed' | 'cancelled' | 'failed'
  gatewayConnection?: string
  gatewayPage?: number
  gatewayTrial?: 'passed' | 'cancelled' | 'failed'
}

function organizationListPage(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2_147_483_647 ? value : undefined
}

function organizationResourceId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : undefined
}

const dashboardOrganizationMembersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/organizations/$organizationId',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): OrganizationDetailSearch => {
    const { section } = search
    if (section === 'members') {
      const page = organizationListPage(search.page)
      return page ? { section, page } : { section }
    }
    if (section === 'namespace-enrollment') return { section }
    const mappingId = section === 'identity' && search.view === 'entitlements' ? organizationResourceId(search.mappingId) : undefined
    if (section === 'employees' || (section === 'identity' && mappingId)) {
      const membershipId = organizationResourceId(search.membershipId)
      const runId = mappingId ? organizationResourceId(search.runId) : undefined
      const q = typeof search.q === 'string' ? search.q.trim().slice(0, 100) : undefined
      const page = organizationListPage(search.page)
      const fromMembers = search.fromMembers === true
      const memberPage = fromMembers ? organizationListPage(search.memberPage) : undefined
      const fromList = !!membershipId && search.fromList === true
      return { section, ...(mappingId && { view: 'entitlements', mappingId }), ...(membershipId && { membershipId }), ...(runId && { runId }),
        ...(q && { q }), ...(page && { page }), ...(fromMembers && { fromMembers }), ...(memberPage && { memberPage }), ...(fromList && { fromList }) }
    }
    if (section === 'login' || section === 'directory') return { section: 'identity', view: section }
    if (section === 'runs') return { section: 'identity', view: 'feishu-history' }
    if (section === 'identity') {
      const view = allowedSearchValue(search.view, ['login', 'domains', 'directory', 'feishu-history', 'first-login', 'entitlements'])
      if (view === 'login') {
        const samlConnection = organizationResourceId(search.samlConnection)
        const samlTrial = allowedSearchValue(search.samlTrial, ['passed', 'cancelled', 'failed'])
        const samlPage = search.samlPage === 0 ? 0 : organizationListPage(search.samlPage)
        const gatewayConnection = organizationResourceId(search.gatewayConnection)
        const gatewayTrial = allowedSearchValue(search.gatewayTrial, ['passed', 'cancelled', 'failed'])
        const gatewayPage = search.gatewayPage === 0 ? 0 : organizationListPage(search.gatewayPage)
        return { section, view, ...(samlConnection && { samlConnection, samlPage, samlTrial }),
          ...(gatewayConnection && { gatewayConnection, gatewayPage, gatewayTrial }) }
      }
      const sourceId = view === 'directory' || view === 'feishu-history' ? organizationResourceId(search.sourceId) : undefined
      return view ? { section, view, ...(sourceId && { sourceId }) } : { section }
    }
    return {}
  },
  component: OrganizationMembersPage,
})

const dashboardNamespaceMembersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug/members',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { view?: 'ownership-remediation' } => (
    search.view === 'ownership-remediation' ? { view: search.view } : {}
  ),
  component: NamespaceMembersPage,
})

const dashboardNamespaceReviewsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug/reviews',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { queue?: 'user' | 'sync' } => ({
    queue: search.queue === 'sync' ? 'sync' : undefined,
  }),
  component: NamespaceReviewsPage,
})

const dashboardNamespaceGithubSourcesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug/github-sources',
  beforeLoad: requireAuth,
  component: NamespaceGithubSourcesPage,
})

const dashboardGovernanceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/governance',
  beforeLoad: requireAuth,
  component: GovernancePage,
})

const dashboardGithubSyncRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/github-sync',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): {
    runId?: string; sourceId?: number; repositoryId?: number; tab?: 'overview' | 'repositories' | 'runs';
    drawer?: 'collection' | 'settings'; page?: number; runPage?: number; q?: string;
    originType?: GithubSyncRepositoryQuery['originType']; state?: GithubSyncRepositoryQuery['state'];
    sourceStatus?: GithubSyncRepositoryQuery['sourceStatus']; runKind?: GithubSyncRunQuery['kind'];
    runStatus?: GithubSyncRunQuery['status']; asOf?: string;
  } => ({
    runId: typeof search.runId === 'string' && /^[0-9a-f-]{36}$/i.test(search.runId) ? search.runId : undefined,
    sourceId: (typeof search.sourceId === 'number' || typeof search.sourceId === 'string')
      && Number.isSafeInteger(Number(search.sourceId)) && Number(search.sourceId) > 0
      ? Number(search.sourceId) : undefined,
    repositoryId: (typeof search.repositoryId === 'number' || typeof search.repositoryId === 'string')
      && Number.isSafeInteger(Number(search.repositoryId)) && Number(search.repositoryId) > 0
      ? Number(search.repositoryId) : undefined,
    tab: allowedSearchValue(search.tab, ['overview', 'repositories', 'runs'] as const),
    drawer: allowedSearchValue(search.drawer, ['collection', 'settings'] as const),
    page: Number.isSafeInteger(Number(search.page)) && Number(search.page) >= 0 ? Number(search.page) : undefined,
    runPage: Number.isSafeInteger(Number(search.runPage)) && Number(search.runPage) >= 0 ? Number(search.runPage) : undefined,
    q: typeof search.q === 'string' ? search.q.slice(0, 120) : undefined,
    originType: allowedSearchValue(search.originType, ['CURATED_REPOSITORY', 'CURATED_OWNER', 'SEARCH_RULE', 'OFFICIAL_DISCOVERY', 'TEAM_CONFIG'] as const),
    state: allowedSearchValue(search.state, ['REGISTERED', 'PENDING', 'VALIDATING', 'NO_VALID_SKILL', 'VALIDATION_FAILED', 'UNREACHABLE', 'BOUND_WITHOUT_SOURCE'] as const),
    sourceStatus: allowedSearchValue(search.sourceStatus, ['ACTIVE', 'PAUSED', 'UNREACHABLE'] as const),
    runKind: allowedSearchValue(search.runKind, ['DISCOVERY', 'REPOSITORY_SYNC'] as const),
    runStatus: allowedSearchValue(search.runStatus, ['QUEUED', 'LEASED', 'RETRY_WAIT', 'PARTIAL', 'ACQUISITION_COMPLETE', 'FAILED'] as const),
    asOf: typeof search.asOf === 'string' && !Number.isNaN(Date.parse(search.asOf)) ? search.asOf : undefined,
  }),
  component: GithubSyncPage,
})

const dashboardGithubDeepDiscoveryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/github-deep-discovery',
  beforeLoad: async (ctx) => {
    await requireAuth(ctx)
    throw redirect({ to: '/dashboard/github-sync', search: { drawer: 'collection' } })
  },
})

const dashboardReviewsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/reviews',
  beforeLoad: requireAuth,
  validateSearch: validateReviewSearch,
  component: ReviewsPage,
})

const dashboardRepositoryReviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/reviews/repositories/$snapshotId',
  beforeLoad: requireAuth,
  validateSearch: validateReviewSearch,
  component: RepositoryReviewPage,
})

const dashboardReviewProgressRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/review-progress',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): {
    status?: 'PENDING' | 'APPROVED' | 'REJECTED'
    type?: 'SKILL_VERSION' | 'SUITE_VERSION'
    q?: string
    page?: number
  } => ({
    status: search.status === 'PENDING' || search.status === 'APPROVED' || search.status === 'REJECTED'
      ? search.status
      : undefined,
    type: search.type === 'SKILL_VERSION' || search.type === 'SUITE_VERSION'
      ? search.type
      : undefined,
    q: typeof search.q === 'string' && search.q.trim() ? search.q.trim() : undefined,
    page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
  }),
  component: ReviewProgressPage,
})

const dashboardReportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/reports',
  beforeLoad: requireAuth,
  component: ReportsPage,
})

const dashboardReviewDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/reviews/$id',
  beforeLoad: requireAuth,
  validateSearch: validateReviewSearch,
  component: ReviewDetailPage,
})

const dashboardNamespaceReviewDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/namespaces/$slug/reviews/$id',
  beforeLoad: requireAuth,
  validateSearch: validateReviewSearch,
  component: NamespaceReviewDetailPage,
})

const dashboardPromotionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/promotions',
  beforeLoad: requireAuth,
  component: PromotionsPage,
})

const dashboardStarsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/stars',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({
    page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
  }),
  component: MyStarsPage,
})

const dashboardSubscriptionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/subscriptions',
  beforeLoad: requireAuth,
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({
    page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
  }),
  component: MySubscriptionsPage,
})

const notificationEmailBatchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/notifications/email/$id',
  beforeLoad: requireAuth,
  component: createLazyRouteComponent(() => import('@/pages/notification-email-batch'), 'NotificationEmailBatchPage'),
})

const dashboardNotificationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/notifications',
  beforeLoad: requireAuth,
  component: NotificationsPage,
})

const dashboardTokensRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'dashboard/tokens',
  beforeLoad: requireAuth,
  component: TokensPage,
})

const cliAuthRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'cli/auth',
  component: CliAuthPage,
  validateSearch: (search: Record<string, unknown>): Record<string, string> => {
    // Preserve all CLI auth parameters - use empty string instead of undefined to prevent TanStack Router from removing them
    return {
      redirect_uri: typeof search.redirect_uri === 'string' ? search.redirect_uri : '',
      label_b64: typeof search.label_b64 === 'string' ? search.label_b64 : '',
      label: typeof search.label === 'string' ? search.label : '',
      state: typeof search.state === 'string' ? search.state : '',
    }
  },
})

const deviceAuthRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'device',
  component: DeviceAuthPage,
})

const settingsSecurityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings/security',
  beforeLoad: requireAuth,
  component: SecuritySettingsPage,
})

const settingsProfileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings/profile',
  beforeLoad: requireAuth,
  component: ProfileSettingsPage,
})

const settingsNotificationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings/notifications',
  beforeLoad: requireAuth,
  component: NotificationSettingsPage,
})

const settingsAccountsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'settings/accounts',
  beforeLoad: requireAuth,
  component: AccountSettingsPage,
})

const skillOverviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'overview',
  beforeLoad: requireAuth,
  component: SkillOverviewPage,
})

const adminUsersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/users',
  beforeLoad: requireAuth,
  component: AdminUsersPage,
})

const adminAuditLogRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/audit-log',
  beforeLoad: requireAuth,
  component: AuditLogPage,
})

const adminLabelsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/labels',
  beforeLoad: requireAuth,
  component: AdminLabelsPage,
})

const systemConfigRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/system-config',
  beforeLoad: requireAuth,
  component: SystemConfigPage,
})

const adminNamespaceEnrollmentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/namespace-enrollment',
  beforeLoad: requireAuth,
  component: AdminNamespaceEnrollmentPage,
})

const adminOrganizationLoginPolicyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/organization-login-policy',
  beforeLoad: requireAuth,
  component: AdminOrganizationLoginPolicyPage,
})

const adminNamespacesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'admin/namespaces',
  beforeLoad: requireAuth,
  component: AdminNamespacesPage,
})

const featuredRoute = createRoute({ getParentRoute: () => rootRoute, path: '/featured', component: FeaturedPage })
const recommendationTopicRoute = createRoute({ getParentRoute: () => rootRoute, path: '/topics/$topicId', component: RecommendationTopicPage })

const routeTree = rootRoute.addChildren([
  featuredRoute,
  recommendationTopicRoute,
  landingRoute,
  skillsRoute,
  loginRoute,
  organizationLoginConfirmationRoute,
  enterpriseSetupRoute,
  resetPasswordRoute,
  privacyRoute,
  searchRoute,
  githubSkillsRoute,
  suitesRoute,
  suiteDetailRoute,
  termsRoute,
  namespaceRoute,
  joinRoute,
  skillDetailRoute,
  skillVersionCompareRoute,
  dashboardRoute,
  dashboardSkillsRoute,
  dashboardHandoverRoute,
  dashboardPublishRoute,
  dashboardSuitesRoute,
  dashboardSuiteManagementRoute,
  dashboardSuitePublishingTaskRoute,
  dashboardSuiteCreateRoute,
  dashboardSuiteEditRoute,
  dashboardSuiteVersionCreateRoute,
  dashboardNamespacesRoute,
  dashboardNamespaceManagementRoute,
  dashboardNamespaceSettingsRoute,
  dashboardOrganizationsRoute,
  dashboardOrganizationMembersRoute,
  dashboardNamespaceMembersRoute,
  dashboardNamespaceReviewsRoute,
  dashboardNamespaceGithubSourcesRoute,
  dashboardNamespaceReviewDetailRoute,
  dashboardGovernanceRoute,
  dashboardGithubSyncRoute,
  dashboardGithubDeepDiscoveryRoute,
  dashboardReviewsRoute,
  dashboardRepositoryReviewRoute,
  dashboardReviewProgressRoute,
  dashboardReportsRoute,
  dashboardReviewDetailRoute,
  dashboardPromotionsRoute,
  dashboardStarsRoute,
  dashboardSubscriptionsRoute,
  dashboardNotificationsRoute,
  notificationEmailBatchRoute,
  dashboardTokensRoute,
  cliAuthRoute,
  deviceAuthRoute,
  settingsSecurityRoute,
  settingsProfileRoute,
  settingsNotificationsRoute,
  settingsAccountsRoute,
  skillOverviewRoute,
  adminUsersRoute,
  adminAuditLogRoute,
  adminLabelsRoute,
  systemConfigRoute,
  adminNamespaceEnrollmentRoute,
  adminOrganizationLoginPolicyRoute,
  adminNamespacesRoute,
])

export const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  // A public organization short name can look like a JSON scalar, including large integers.
  parseSearch: (search) => {
    const parsed = defaultParseSearch(search)
    if (!('organization' in parsed)) return parsed
    const organizations = new URLSearchParams(search).getAll('organization')
    if (organizations.length === 1) parsed.organization = organizations[0]
    return parsed
  },
  stringifySearch: (search) => {
    const serialized = defaultStringifySearch(search)
    if (typeof search.organization !== 'string') return serialized
    const params = new URLSearchParams(serialized)
    params.set('organization', search.organization)
    return `?${params}`
  },
  defaultNotFoundComponent: DefaultNotFound,
  defaultErrorComponent: RouteError,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
