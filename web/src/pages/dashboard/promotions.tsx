import { UserSummary } from '@/shared/components/user-summary'
import { formatSkillCoordinate } from '@/shared/lib/skill-coordinate'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePromotionList } from '@/features/promotion/use-promotion-list'
import { useAdminPromotionRevocationHistory } from '@/features/promotion/use-promotion-revocations'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'
import { Pagination } from '@/shared/components/pagination'
import { formatLocalDateTime } from '@/shared/lib/date-time'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Card } from '@/shared/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import type { PagedResponse, PromotionTask } from '@/api/types'
import type { PromotionSortDirection, PromotionStatus } from '@/features/promotion/use-promotion-list'

type HistoryPromotionStatus = Extract<PromotionStatus, 'APPROVED' | 'REJECTED'>
type PromotionPage = PagedResponse<PromotionTask>

const PAGE_SIZE = 20

function formatUserName(displayName: string | null | undefined, userId: string | null | undefined, fallback: string) {
  return displayName || userId || fallback
}

function sourceCoordinate(item: PromotionTask) {
  return formatSkillCoordinate(item.sourceNamespace, item.sourceSkillSlug)
}

function SorterGlyph({ direction }: { direction: PromotionSortDirection }) {
  return (
    <span aria-hidden="true" className="flex h-4 w-3 flex-col items-center justify-center gap-0.5">
      <span
        className={cn(
          'h-0 w-0 border-x-[4px] border-b-[5px] border-x-transparent',
          direction === 'ASC' ? 'border-b-foreground' : 'border-b-muted-foreground/45'
        )}
      />
      <span
        className={cn(
          'h-0 w-0 border-x-[4px] border-t-[5px] border-x-transparent',
          direction === 'DESC' ? 'border-t-foreground' : 'border-t-muted-foreground/45'
        )}
      />
    </span>
  )
}

function PromotionPagination({ data, onPageChange }: { data: PromotionPage; onPageChange: (page: number) => void }) {
  const totalPages = data.size > 0 ? Math.ceil(data.total / data.size) : 0
  if (totalPages <= 1) {
    return null
  }
  return <Pagination analyticsId="promotion.list.paginate" page={data.page} totalPages={totalPages} onPageChange={onPageChange} />
}

function useClampPromotionPage(data: PromotionPage | undefined, page: number, onPageChange: (page: number) => void) {
  useEffect(() => {
    if (!data) {
      return
    }
    const totalPages = data.size > 0 ? Math.ceil(data.total / data.size) : 0
    if (page > 0 && page >= totalPages) {
      onPageChange(Math.max(0, totalPages - 1))
    }
  }, [data, onPageChange, page])
}

function RevocationHistoryList() {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(0)
  const { data, isLoading, error } = useAdminPromotionRevocationHistory(page, PAGE_SIZE)

  if (isLoading) return <div className="h-32 animate-shimmer rounded-xl" />
  if (error) return <p className="text-sm text-destructive">{t('promotions.revocationLoadError')}</p>
  if (!data?.items.length) return <div className="rounded-xl border border-dashed border-border/70 p-10 text-center text-muted-foreground">{t('promotions.revocationHistoryEmpty')}</div>

  const totalPages = data.size > 0 ? Math.ceil(data.total / data.size) : 0
  return (
    <div className="space-y-4">
      {data.items.map((item) => (
        <Card key={item.id} className="space-y-2 p-5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-foreground">@semi/{item.skillSlug}</p>
            <span className="text-muted-foreground">{item.reviewedAt ? formatLocalDateTime(item.reviewedAt, i18n.language) : t('promotions.emptyValue')}</span>
          </div>
          <p className="text-muted-foreground">{t(`promotions.revocationStatus.${item.status}`)} · {t('promotions.revocationIds', { source: item.sourceSkillId, target: item.targetSkillId })}</p>
          <p className="text-muted-foreground">{t('promotions.revocationActors', { submitter: item.submittedBy, reviewer: item.reviewedBy ?? t('promotions.emptyValue') })}</p>
          {item.reason && <p className="break-words text-muted-foreground">{t('promotions.revocationReason', { reason: item.reason })}</p>}
          {item.reviewComment && <p className="break-words text-muted-foreground">{t('promotions.revocationReviewComment', { comment: item.reviewComment })}</p>}
        </Card>
      ))}
      {totalPages > 1 && <Pagination analyticsId="promotion.revocation.paginate" page={data.page} totalPages={totalPages} onPageChange={setPage} />}
    </div>
  )
}

function PromotionHistoryTable({
  status,
  sortDirection,
  page,
  onPageChange,
  onToggleSort,
}: {
  status: HistoryPromotionStatus
  sortDirection: PromotionSortDirection
  page: number
  onPageChange: (page: number) => void
  onToggleSort: () => void
}) {
  const { t, i18n } = useTranslation()
  const { data, isLoading } = usePromotionList({
    status,
    page,
    size: PAGE_SIZE,
    sortBy: 'reviewedAt',
    sortDirection,
  })
  const nextDirection = sortDirection === 'DESC' ? 'ASC' : 'DESC'
  const sortLabel = nextDirection === 'ASC' ? t('promotions.sortReviewedTimeAsc') : t('promotions.sortReviewedTimeDesc')
  useClampPromotionPage(data, page, onPageChange)

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-16 animate-shimmer rounded-xl" />
        ))}
      </div>
    )
  }

  if (!data || data.items.length === 0) {
    return <div className="rounded-xl border border-dashed border-border/70 p-10 text-center text-muted-foreground">{t('promotions.empty')}</div>
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border/60">
        <Table aria-label={t('promotions.historyTableLabel')}>
        <TableHeader>
          <TableRow className="bg-muted/35">
            <TableHead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{t('promotions.colSkill')}</TableHead>
            <TableHead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{t('promotions.colVersion')}</TableHead>
            <TableHead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{t('promotions.colSubmitter')}</TableHead>
            <TableHead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{t('promotions.colReviewer')}</TableHead>
            <TableHead aria-sort={sortDirection === 'DESC' ? 'descending' : 'ascending'} className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <Button data-analytics-id="promotion.history.sort"
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-2 px-0 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:bg-transparent hover:text-foreground"
                aria-label={sortLabel}
                onClick={onToggleSort}
              >
                {t('promotions.colReviewedAt')}
                <SorterGlyph direction={sortDirection} />
              </Button>
            </TableHead>
            <TableHead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{t('promotions.colReviewComment')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((item) => {
            const reviewCommentId = `promotion-review-comment-${item.id}`
            return (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="min-w-0">
                    <div className="break-words font-medium text-foreground">{item.sourceSkillDisplayName}</div>
                    <div className="text-xs text-primary">{t(item.requestKind === 'UPDATE' ? 'promotions.kindUpdate' : 'promotions.kindInitial')}</div>
                    <div className="break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{sourceCoordinate(item)}</div>
                  </div>
                </TableCell>
                <TableCell>{t('promotions.versionTag', { version: item.sourceVersion })}</TableCell>
                <TableCell><UserSummary name={formatUserName(item.submittedByName, item.submittedBy, t('promotions.emptyValue'))} inline /></TableCell>
                <TableCell><UserSummary name={formatUserName(item.reviewedByName, item.reviewedBy, t('promotions.emptyValue'))} inline /></TableCell>
                <TableCell>{item.reviewedAt ? formatLocalDateTime(item.reviewedAt, i18n.language) : t('promotions.emptyValue')}</TableCell>
                <TableCell className="max-w-[18rem]">
                  {item.reviewComment ? (
                    <>
                      <p id={`${reviewCommentId}-visible`} aria-describedby={reviewCommentId} className="line-clamp-2 break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">
                        {item.reviewComment}
                      </p>
                      <span id={reviewCommentId} className="sr-only">{item.reviewComment}</span>
                    </>
                  ) : (
                    t('promotions.emptyValue')
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
        </Table>
      </div>
      <PromotionPagination data={data} onPageChange={onPageChange} />
    </div>
  )
}

/**
 * Read-only promotion and revocation history.
 */
export function PromotionsPage() {
  const { t } = useTranslation()
  const [pages, setPages] = useState<Record<HistoryPromotionStatus, number>>({
    APPROVED: 0,
    REJECTED: 0,
  })
  const [historySortDirection, setHistorySortDirection] = useState<Record<HistoryPromotionStatus, PromotionSortDirection>>({
    APPROVED: 'DESC',
    REJECTED: 'DESC',
  })

  function toggleHistorySort(status: HistoryPromotionStatus) {
    setHistorySortDirection((current) => ({
      ...current,
      [status]: current[status] === 'DESC' ? 'ASC' : 'DESC',
    }))
  }

  function changePage(status: HistoryPromotionStatus, page: number) {
    setPages((current) => ({ ...current, [status]: page }))
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <DashboardPageHeader title={t('promotions.title')} subtitle={t('promotions.subtitle')} />
      <Tabs defaultValue="APPROVED">
        <div className="max-w-full overflow-x-auto">
          <TabsList>
            <TabsTrigger data-analytics-id="promotion.approved.tab" value="APPROVED">{t('promotions.tabApproved')}</TabsTrigger>
            <TabsTrigger data-analytics-id="promotion.rejected.tab" value="REJECTED">{t('promotions.tabRejected')}</TabsTrigger>
            <TabsTrigger data-analytics-id="promotion.revocation.history" value="REVOCATION_HISTORY">{t('promotions.tabRevocationHistory')}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="REVOCATION_HISTORY" className="mt-6">
          <RevocationHistoryList />
        </TabsContent>
        <TabsContent value="APPROVED" className="mt-6">
          <PromotionHistoryTable
            status="APPROVED"
            sortDirection={historySortDirection.APPROVED}
            page={pages.APPROVED}
            onPageChange={(page) => changePage('APPROVED', page)}
            onToggleSort={() => toggleHistorySort('APPROVED')}
          />
        </TabsContent>
        <TabsContent value="REJECTED" className="mt-6">
          <PromotionHistoryTable
            status="REJECTED"
            sortDirection={historySortDirection.REJECTED}
            page={pages.REJECTED}
            onPageChange={(page) => changePage('REJECTED', page)}
            onToggleSort={() => toggleHistorySort('REJECTED')}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
