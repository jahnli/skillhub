import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as Popover from '@radix-ui/react-popover'
import { useTranslation } from 'react-i18next'
import {
  Box,
  Download,
  Upload,
  Users,
  Clock,
  Star,
  ClipboardList,
  Check,
  PieChart,
  Building2,
  BarChartHorizontal,
  LineChart,
  CalendarDays,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '@/features/auth/use-auth'
import { fetchJson } from '@/api/client'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { UserIdentity } from '@/shared/components/user-identity'
import { getUserIdentityProfile } from '@/shared/lib/user-identity-profile'
import { canAccessRoute } from '@/shared/lib/role-guard'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Table, TableHead, TableHeader, TableRow, TableBody, TableCell } from '@/shared/ui/table'
import { DepartmentPicker } from '@/features/overview/department-picker'
import { DepartmentPickerSkeleton, OverviewSkeleton } from '@/features/overview/overview-skeleton'
import { Bars, Donut, Trend } from '@/features/overview/charts'
import {
  ALL,
  ROOT,
  UNASSIGNED,
  departments,
  preset,
  summarize,
  todayInShanghai,
  type Overview,
  type Period,
} from '@/features/overview/model'
import './skill-overview.css'

function SectionHeading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="ov-heading">
      <Icon size={20} />
      <h2>{title}</h2>
      {children}
    </div>
  )
}
function Chart({
  icon: Icon,
  title,
  note,
  centerContent = false,
  children,
}: {
  icon: LucideIcon
  title: string
  note?: string
  centerContent?: boolean
  children: ReactNode
}) {
  return (
    <div className={centerContent ? 'ov-chart ov-chart-centered' : 'ov-chart'}>
      <div className="ov-chart-head">
        <Icon size={16} />
        <h3>{title}</h3>
        <small>{note}</small>
      </div>
      {children}
    </div>
  )
}
function DataTable({ columns, rows }: { columns: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <div className="ov-table">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead scope="col" key={c}>
                {c}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key}>
              {r.cells.map((cell, i) => (
                <TableCell key={columns[i]}>{cell}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Results({
  data,
  scope,
  period,
  changeScope,
}: {
  data: Overview
  scope: string
  period: Period
  changeScope: (id: string) => void
}) {
  const { t } = useTranslation()
  const tr = (key: string) => t(`skillOverview.${key}`)
  const [page, setPage] = useState(0)
  const stats = useMemo(() => summarize(data, scope, period), [data, scope, period])
  const tree = useMemo(() => departments(data), [data])
  const label = (id: string) =>
    tree.items.get(id)?.name ?? tr(id === ROOT ? 'direct' : id === UNASSIGNED ? 'unassigned' : 'all')
  const path = [
    tr('all'),
    ...(tree.items.has(scope) ? tree.path(scope).map(label) : scope === ALL ? [] : [label(scope)]),
  ]
  const m = stats.total
  const count = (n: number) => n.toLocaleString()
  const periodCount = (n: number) => (stats.available ? count(n) : '—')
  const coverage = (n: number, total: number) =>
    stats.available && total ? `${((100 * n) / total).toFixed(1)}%` : '—'
  const metrics: [string, string, LucideIcon][] = [
    ['inventory', count(m.inventory), Box],
    ['lifetime', count(m.lifetime), Download],
    ['submissions', count(m.submissions), Upload],
    ['contributors', count(m.contributors), Users],
    ['downloads', periodCount(m.downloads), Download],
    ['first', count(m.first), Star],
    ['covered', periodCount(m.covered), Check],
    ['coverage', coverage(m.covered, m.inventory), PieChart],
    ['pending', count(m.pending), ClipboardList],
    ['age', stats.age === null ? '—' : t('skillOverview.days', { count: stats.age }), Clock],
  ]
  const hasChildren = [...tree.items.values()].some((d) => d.parentId === scope)
  const branches = stats.rows.map(([key, v]) => ({
    key,
    label: key === scope && hasChildren ? tr('direct') : label(key),
    v,
  }))
  const pages = Math.ceil(stats.people.length / 5)
  const current = Math.min(page, Math.max(pages - 1, 0))
  const missing = data.downloadsAvailableFrom
    ? t('skillOverview.incompletePeriod', { start: period.start, end: period.end })
    : tr('historyMissing')
  const dailyNote = stats.dailyComplete ? tr('daily') : data.downloadsAvailableFrom
    ? t('skillOverview.historyFrom', { date: data.downloadsAvailableFrom })
    : tr('noDailyData')
  const partial = !!data.downloadsAvailableFrom && !stats.available
  const noDownloads = (
    <p className="ov-empty">{partial ? tr('noObservedDownloads') : stats.available ? tr('noDownloads') : missing}</p>
  )
  return (
    <>
      <div className="ov-scope">
        <span>{path.join(' / ')}</span>
        <span className="ov-chip">{tr('descendants')}</span>
      </div>
      <div className="ov-metrics">
        {metrics.map(([key, value, Icon]) => (
          <div key={key} className="ov-stat">
            <div className="ov-label">
              <span className="ov-badge">
                <Icon size={15} />
              </span>
              {tr(key)}
            </div>
            <div className="ov-value">{value}</div>
            <div className="ov-desc">{tr(`hints.${key}`)}</div>
          </div>
        ))}
      </div>
      {!stats.available && <p className="ov-notice">{missing}</p>}
      <section className="ov-panel">
        <SectionHeading icon={Building2} title={tr('departmentStats')} />
        <DataTable
          columns={[
            'department',
            'submissions',
            'contributorColumn',
            'first',
            'inventory',
            'received',
            'lifetime',
            'coverage',
          ].map(tr)}
          rows={branches.map(({ key, label: name, v }) => ({
            key,
            cells: [
              key === scope ? (
                name
              ) : (
                <button className="ov-drill" onClick={() => changeScope(key)}>
                  {name}
                </button>
              ),
              count(v.submissions),
              count(v.contributors),
              count(v.first),
              count(v.inventory),
              periodCount(v.downloads),
              count(v.lifetime),
              coverage(v.covered, v.inventory),
            ],
          }))}
        />
        <div className="ov-pair">
          <Chart title={tr('bySubmissions')} icon={BarChartHorizontal}>
            <Bars
              title={tr('bySubmissions')}
              rows={branches.map((r) => ({ ...r, value: r.v.submissions }))}
            />
          </Chart>
          <Chart
            title={tr('periodShare')}
            centerContent
            icon={PieChart}
          >
            {m.downloads > 0 ? (
              <Donut title={tr('periodShare')} rows={branches.map((r) => ({ ...r, value: r.v.downloads }))} />
            ) : (
              noDownloads
            )}
          </Chart>
        </div>
      </section>
      <section className="ov-panel">
        <SectionHeading icon={Users} title={tr('people')}>
          <span className="ov-chip">{t('skillOverview.peopleChip', { count: m.contributors })}</span>
          <span className="ov-chip ov-green">
            {t('skillOverview.submissionChip', { count: m.submissions })}
          </span>
        </SectionHeading>
        {pages ? (
          <>
            <DataTable
              columns={['person', 'memberDepartment', 'submissions', 'lastSubmission'].map(tr)}
              rows={stats.people
                .slice(current * 5, current * 5 + 5)
                .map((p) => ({
                  key: p.id!,
                  cells: [
                    <UserIdentity profile={getUserIdentityProfile({
                      ...p.card,
                      userId: p.id!,
                      name: p.name || p.id!,
                      avatarUrl: p.avatarUrl,
                      email: p.email,
                      department: p.card?.department || tree.items.get(p.department!)?.name,
                    })} />,
                    label(p.department!),
                    count(p.submissions!),
                    p.lastSubmission,
                  ],
                }))}
            />
            <div className="ov-pager">
              <span>{t('skillOverview.peopleTotal', { count: m.contributors })}</span>
              <Button size="xs" variant="outline" disabled={!current} onClick={() => setPage(current - 1)}>
                {tr('prev')}
              </Button>
              {current + 1} / {pages}
              <Button
                size="xs"
                variant="outline"
                disabled={current + 1 >= pages}
                onClick={() => setPage(current + 1)}
              >
                {tr('next')}
              </Button>
            </div>
          </>
        ) : (
          <p className="ov-empty">{tr('noSubmissions')}</p>
        )}
      </section>
      <section className="ov-panel">
        <SectionHeading icon={LineChart} title={tr('usage')} />
        <div className="ov-pair">
          <Chart title={tr('periodRank')} icon={BarChartHorizontal} note={tr('topFive')}>
            {stats.top.length > 0 ? (
              <Bars
                title={tr('periodRank')}
                rows={stats.top.map((r) => ({ key: r.id, label: r.name, value: r.count }))}
              />
            ) : (
              noDownloads
            )}
          </Chart>
          <Chart title={tr('trend')} icon={LineChart} note={dailyNote}>
            <Trend title={tr('trend')} days={stats.trend} />
          </Chart>
        </div>
      </section>
    </>
  )
}

export function SkillOverviewPage() {
  const { t } = useTranslation()
  const { user, isLoading } = useAuth()
  if (isLoading) return <LoadingIndicator />
  if (!user) return null
  if (!canAccessRoute(user.platformRoles, ['AUDITOR', 'SUPER_ADMIN']))
    return (
      <div className="ov-frame py-5">
        <DashboardPageHeader title={t('skillOverview.title')} subtitle={t('skillOverview.accessRequired')} />
      </div>
    )
  return (
    <DepartmentStatistics
      key={JSON.stringify([user.userId, user.platformRoles])}
      userId={user.userId}
      viewerRoles={user.platformRoles}
    />
  )
}

function DepartmentStatistics({ userId, viewerRoles }: { userId: string; viewerRoles: string[] }) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState(() => preset('week'))
  const [scope, setScope] = useState(ALL)
  const [dateOpen, setDateOpen] = useState(false)
  const today = todayInShanghai()
  const anniversary = new Date(period.start || today)
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1)
  if (period.start.endsWith('-02-29')) anniversary.setUTCDate(0)
  const valid =
    period.start >= '2000-01-01' &&
    period.start <= period.end &&
    period.end <= today &&
    Date.parse(period.end) <= anniversary.getTime()
  const query = useQuery({
    queryKey: ['admin', 'skill-overview', userId, viewerRoles, period],
    queryFn: ({ signal }) =>
      fetchJson<Overview>(`/api/v1/admin/skill-overview?${new URLSearchParams(period)}`, { signal }),
    // Only the directory can be reused across periods within this viewer's session.
    placeholderData: (previous) => previous && { departments: previous.departments },
    enabled: valid,
    staleTime: 60_000,
    retry: false,
  })
  return (
    <section className="ov-frame">
      <div className="ov-toolbar">
        <h1>{t('skillOverview.title')}</h1>
        {query.data ? (
          <DepartmentPicker
            data={query.data}
            value={scope}
            onChange={setScope}
            disabled={query.isFetching || query.isPlaceholderData}
          />
        ) : valid && query.isPending ? (
          <DepartmentPickerSkeleton />
        ) : null}
        <Popover.Root open={dateOpen} onOpenChange={setDateOpen}>
          <Popover.Trigger asChild>
            <Button className="ov-date" type="button" variant="outline">
              <CalendarDays size={16} />
              {period.start.replaceAll('-', '/')} — {period.end.replaceAll('-', '/')}
              <ChevronDown size={14} />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="ov-pop ov-date-pop"
              align="start"
              sideOffset={6}
              collisionPadding={10}
              aria-label={t('skillOverview.dates')}
            >
              {(['start', 'end'] as const).map((k) => (
                <label key={k}>
                  {t(`skillOverview.${k}`)}
                  <Input
                    type="date"
                    required
                    min={k === 'end' ? period.start : '2000-01-01'}
                    max={today}
                    value={period[k]}
                    onChange={(e) => setPeriod({ ...period, [k]: e.target.value })}
                  />
                </label>
              ))}
              {(['week', 'lastWeek', 'month'] as const).map((k) => (
                <Button
                  key={k}
                  variant="ghost"
                  onClick={() => {
                    setPeriod(preset(k))
                    setDateOpen(false)
                  }}
                >
                  {t(`skillOverview.${k}`)}
                </Button>
              ))}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      {!valid ? (
        <p className="ov-pending" role="status">
          {t('skillOverview.invalid')}
        </p>
      ) : query.isError ? (
        <div className="ov-pending" role="alert">
          <p>{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t('skillOverview.retry')}
          </Button>
        </div>
      ) : query.data && !query.isPlaceholderData ? (
        <Results
          key={`${scope}-${period.start}-${period.end}`}
          data={query.data}
          period={period}
          scope={scope}
          changeScope={setScope}
        />
      ) : (
        <OverviewSkeleton />
      )}
    </section>
  )
}
