import { formatSkillCoordinate } from '@/shared/lib/skill-coordinate'
import { formatNamespaceLabel } from '@/shared/lib/builtin-namespace'
import type { SkillLifecycleVersion, SkillSummary } from '@/api/types'
import { buildApiUrl } from '@/api/client'
import { BUILTIN_SKILL_PUBLISHER_ID, SkillPublisher } from './skill-publisher'
import { useTranslation } from 'react-i18next'
import zhGithubSummaries from '@/i18n/locales/zh-github-skill-summaries.json'
import { useAuth } from '@/features/auth/use-auth'
import { useStarredIdSet } from '@/features/social/use-star'
import { Card } from '@/shared/ui/card'
import { Button } from '@/shared/ui/button'
import { Tooltip } from '@/shared/ui/tooltip'
import { useCopyToClipboard } from '@/shared/lib/clipboard'
import { toast } from 'sonner'
import { NamespaceBadge } from '@/shared/components/namespace-badge'
import { SkillAvatar } from './skill-avatar'
import { getHeadlineVersion } from '@/shared/lib/skill-lifecycle'
import { formatCompactCount } from '@/shared/lib/number-format'
import { formatRelativeTime } from '@/shared/lib/format-relative-time'
import { formatLocalDateTimeWithSeconds } from '@/shared/lib/date-time'
import { GitBranch, LayoutGrid, Bookmark, Boxes, ShieldCheck, Clock, Copy, Check, Globe, Users, Lock } from 'lucide-react'

// Match the upstream text so a new sync cannot inherit an outdated translation.
const chineseSummaries = new Map(Object.entries(zhGithubSummaries))

interface SkillCardProps {
  variant?: 'default' | 'market'
  labels?: { slug: string; displayName: string }[]
  analyticsId?: string
  skill: SkillSummary
  onClick?: () => void
  highlightStarred?: boolean
}

function formatCardVersion({ version, submissionDate }: SkillLifecycleVersion, showDate: boolean) {
  if (showDate && submissionDate && /^\d+\.\d+\.\d+$/.test(version)) {
    return `v${version}+${submissionDate.replace(/-/g, '')}`
  }
  return `v${version}`
}

/**
 * Reusable card for displaying one skill in lists such as landing, namespace, search, and stars.
 */
export function SkillCard({ skill, onClick, highlightStarred = true, analyticsId, labels, variant = 'default' }: SkillCardProps) {
  const { t, i18n } = useTranslation()
  const isMarket = variant === 'market'
  const summary = isMarket && skill.source === 'github' && skill.summary && i18n.language.startsWith('zh')
    ? chineseSummaries.get(skill.summary.trim()) ?? skill.summary
    : skill.summary
  const [copied, copy] = useCopyToClipboard()
  const { isAuthenticated } = useAuth()
  // Batch highlight via shared ['skills','stars'] — never N× useStar per grid row.
  const { starredIds } = useStarredIdSet(highlightStarred && isAuthenticated)
  const showStarredHighlight = highlightStarred && isAuthenticated && starredIds.has(skill.id)
  const headlineVersion = getHeadlineVersion(skill)
  const versionLabel = headlineVersion && (headlineVersion.syncRevision
    ? t('review.githubRevisionValue', { count: headlineVersion.syncRevision })
    : formatCardVersion(headlineVersion, isMarket && skill.source !== 'github'))
  const isInteractive = typeof onClick === 'function'
  const complianceItems = skill.complianceSnapshot?.items?.filter((item) => item.standard || item.controlId) ?? []
  const downloadLabel = t('skillCard.downloads', { value: formatCompactCount(skill.downloadCount) })
  const starLabel = t('skillCard.stars', { count: skill.starCount })
  const namespaceLabel = formatNamespaceLabel(skill.namespace, skill.namespaceDisplayName, t('myNamespaces.typeGlobal'))
  const visibilityLabel = skill.visibility === 'PUBLIC'
    ? t('publish.visibilityOptions.public')
    : skill.visibility === 'NAMESPACE_ONLY'
      ? t('skillCard.namespaceMembersOnly')
      : skill.visibility === 'PRIVATE' ? t('publish.visibilityOptions.private') : undefined
  const VisibilityIcon = skill.visibility === 'PUBLIC' ? Globe : skill.visibility === 'NAMESPACE_ONLY' ? Users : Lock
  const ownerDisplayName = skill.ownerId === BUILTIN_SKILL_PUBLISHER_ID
    ? t('skillCard.builtinPublisher')
    : skill.ownerDisplayName?.trim()
  const ownerImageUrl = skill.ownerAvatarUrl?.trim()
  const ownerAvatarUrl = ownerImageUrl?.startsWith('/') && !ownerImageUrl.startsWith('//')
    ? buildApiUrl(ownerImageUrl)
    : ownerImageUrl || undefined
  const publisher = ownerDisplayName ? (
    <SkillPublisher skill={skill} name={ownerDisplayName} avatarUrl={ownerAvatarUrl} />
  ) : null
  const coordinate = formatSkillCoordinate(skill.namespace, skill.slug)
  const copyCoordinateLabel = `${t('skillDetail.copyCoordinate')}: ${coordinate}`
  const copyCoordinateButton = (
    <Tooltip text={copied ? t('copyButton.copied') : copyCoordinateLabel}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="shrink-0 text-muted-foreground"
        aria-label={copyCoordinateLabel}
        onClick={async (event) => {
          event.stopPropagation()
          try {
            await copy(coordinate)
          } catch {
            toast.error(t('skillCard.copyFailed'))
          }
        }}
      >
        {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5 text-success" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
        <span className="sr-only" role="status">{copied ? t('copyButton.copied') : ''}</span>
      </Button>
    </Tooltip>
  )

  return (
    <Card
      data-analytics-id={isInteractive ? analyticsId : undefined}
      className="group relative h-full min-w-0 cursor-pointer overflow-hidden border border-border/60 bg-card p-4 text-card-foreground transition-[transform,box-shadow,border-color] duration-150 ease-out card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
      style={{ borderColor: 'hsl(var(--border-card))', boxShadow: 'var(--shadow-card)' }}
      onClick={onClick}
      onKeyDown={(event) => {
        if (!isInteractive || event.target !== event.currentTarget) {
          return
        }

        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      }}
      role={isInteractive ? 'link' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
    >
      <div className="flex h-full flex-col">
        {isMarket ? (
          <>
            <div className="mb-1.5 flex min-w-0 items-start gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-1">
                <Tooltip text={skill.displayName}>
                  <h3 className="min-w-0 line-clamp-2 text-base font-semibold [overflow-wrap:anywhere]">
                    {skill.displayName}
                  </h3>
                </Tooltip>
                {copyCoordinateButton}
              </div>
              {visibilityLabel && (
                <span
                  className={`badge-soft max-w-[60%] shrink-0 gap-1 [overflow-wrap:anywhere] ${skill.visibility === 'PUBLIC' ? 'badge-soft-green' : skill.visibility === 'NAMESPACE_ONLY' ? 'badge-soft-blue' : 'bg-muted text-muted-foreground'}`}
                  aria-label={`${t('publish.visibility')}: ${visibilityLabel}`}
                >
                  <VisibilityIcon aria-hidden="true" className="h-3 w-3 shrink-0" />
                  <span>{visibilityLabel}</span>
                </span>
              )}
            </div>
            <NamespaceBadge className="mb-2 block max-w-full self-start truncate" type="TEAM" name={namespaceLabel} tooltip={namespaceLabel} />
          </>
        ) : (
          <div className="mb-3 flex min-w-0 items-start gap-3">
            <SkillAvatar name={skill.displayName} url={skill.avatarUrl} seed={`${skill.namespace}/${skill.slug}`} />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-start gap-1">
                <Tooltip text={skill.displayName}>
                  <h3
                    className="min-w-0 line-clamp-2 text-base font-semibold [overflow-wrap:anywhere] group-hover:text-primary transition-colors duration-150"
                    style={{ color: 'hsl(var(--foreground))' }}
                  >
                    {skill.displayName}
                  </h3>
                </Tooltip>
                {copyCoordinateButton}
              </div>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
                <NamespaceBadge
                  className="block max-w-full truncate"
                  type="TEAM"
                  name={namespaceLabel}
                  tooltip={namespaceLabel}
                />
                {skill.source === 'github' || skill.source === 'platform' ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    {skill.source === 'github' ? <GitBranch aria-hidden="true" className="h-3 w-3" /> : null}
                    {t(`search.source.${skill.source}`)}
                  </span>
                ) : null}
                {skill.hasVisibleSuites === true ? (
                  <Tooltip text={t('skillCard.relatedSuitesHint')}>
                    <span
                      className="inline-flex max-w-full shrink-0 items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                    >
                      <Boxes aria-hidden="true" className="h-3 w-3 shrink-0" />
                      {t('skillCard.relatedSuites')}
                    </span>
                  </Tooltip>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {summary && (
          <Tooltip text={summary}>
            <p className={`skill-card-summary mb-3 leading-5 text-muted-foreground [overflow-wrap:anywhere] ${isMarket ? 'text-sm' : 'text-xs'}`}>
              {summary}
            </p>
          </Tooltip>
        )}

        {labels?.length ? <ul className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">{labels.map(label => <li key={label.slug}>{label.displayName}</li>)}</ul> : null}

        {isMarket && skill.hasVisibleSuites === true && (
          <Tooltip text={t('skillCard.relatedSuitesHint')}>
            <span className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Boxes aria-hidden="true" className="h-3 w-3 shrink-0" />
              {t('skillCard.relatedSuites')}
            </span>
          </Tooltip>
        )}

        {complianceItems.length > 0 ? (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {complianceItems.slice(0, 2).map((item, index) => (
              <Tooltip key={`${item.standard ?? 'standard'}-${item.controlId ?? index}`} text={item.title}>
                <span
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-success/20 bg-success/10 px-2 py-0.5 text-xs font-medium text-success"
                >
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span className="truncate">{[item.standard, item.controlId].filter(Boolean).join(' · ')}</span>
                </span>
              </Tooltip>
            ))}
            {complianceItems.length > 2 ? (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                +{complianceItems.length - 2}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className={`mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-muted-foreground ${isMarket ? 'text-sm' : 'text-xs'}`}>
          {versionLabel && (
            <Tooltip text={versionLabel}>
              <span className={`max-w-full truncate px-2.5 py-1 rounded-full bg-secondary/60 font-mono font-semibold text-secondary-foreground ${isMarket ? 'text-xs' : 'text-[11px]'}`}>
                {versionLabel}
              </span>
            </Tooltip>
          )}
          <Tooltip text={downloadLabel}>
            <span className="flex items-center gap-1 text-muted-foreground"  aria-label={downloadLabel}>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
              </svg>
              {formatCompactCount(skill.downloadCount)}
            </span>
          </Tooltip>
          <Tooltip text={starLabel}>
            <span
              className={`flex items-center gap-1 ${showStarredHighlight ? 'font-semibold text-warning' : 'text-muted-foreground'}`}
              aria-label={starLabel}
            >
              <Bookmark className={`w-3.5 h-3.5 ${showStarredHighlight ? 'fill-current' : ''}`} />
              {skill.starCount}
            </span>
          </Tooltip>
        </div>
        {isMarket ? (
          <div className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border/50 pt-2 text-sm text-muted-foreground">
            {skill.updatedAt ? (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <time dateTime={skill.updatedAt} className="whitespace-nowrap tabular-nums">{formatLocalDateTimeWithSeconds(skill.updatedAt)}</time>
              </span>
            ) : null}
            {ownerDisplayName && (
              <span className="inline-flex min-w-0 flex-[1_1_6rem] items-center">
                {publisher}
              </span>
            )}
            {skill.source === 'github' || skill.source === 'platform' ? (
              <Tooltip text={t(`search.source.${skill.source}Hint`)}>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1.5">
                  {skill.source === 'github' ? <GitBranch aria-hidden="true" className="h-3.5 w-3.5" /> : <LayoutGrid aria-hidden="true" className="h-3.5 w-3.5" />}
                  {t(`skillCard.source.${skill.source}`)}
                </span>
              </Tooltip>
            ) : null}
          </div>
        ) : (ownerDisplayName || skill.updatedAt) && (
          <div className="mt-2 pt-2 border-t border-border/50 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
            {ownerDisplayName && (
              <span className="flex min-w-0 flex-1 items-center">
                {publisher}
              </span>
            )}
            {skill.updatedAt && (
              <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                {formatRelativeTime(skill.updatedAt, i18n.language)}
              </span>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
