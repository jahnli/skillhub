import { useTranslation } from 'react-i18next'
import { cn } from '@/shared/lib/utils'

function Skeleton({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-md bg-muted dark:bg-foreground/10 motion-safe:animate-pulse', className)}
    />
  )
}

export function DepartmentPickerSkeleton() {
  return <Skeleton className="h-8 w-[200px] max-w-full" />
}

function TableSkeleton() {
  return (
    <div className="ov-table">
      <Skeleton className="h-8" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="grid h-10 grid-cols-4 items-center gap-3 border-b px-3">
          <Skeleton className="h-3 w-[64%]" />
          {[0, 1, 2].map((column) => (
            <Skeleton key={column} className="h-3 w-2/5 justify-self-end" />
          ))}
        </div>
      ))}
    </div>
  )
}

function ChartsSkeleton() {
  return (
    <div className="ov-pair">
      {[0, 1].map((index) => (
        <div key={index} className="ov-chart">
          <Skeleton className="my-3 h-5 w-2/5" />
          <Skeleton className="ov-plot" />
        </div>
      ))}
    </div>
  )
}

export function OverviewSkeleton() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-busy="true" aria-label={t('common.loading')}>
      <div className="ov-scope">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <div className="ov-metrics">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="ov-stat">
            <Skeleton className="h-5 w-[64%] md:my-1" />
            <Skeleton className="mt-3 h-5 w-2/5 md:mb-3" />
            <Skeleton className="hidden h-3 w-[88%] md:mb-2 md:block" />
          </div>
        ))}
      </div>
      {['departments', 'people', 'usage'].map((section) => (
        <div key={section} className="ov-panel">
          <div className="ov-heading">
            <Skeleton className="h-5 w-32" />
          </div>
          {section !== 'usage' && <TableSkeleton />}
          {section !== 'people' && <ChartsSkeleton />}
        </div>
      ))}
    </div>
  )
}
