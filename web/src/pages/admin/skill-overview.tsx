import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Boxes, Download, Upload, Users, Clock, Send, ClipboardList } from 'lucide-react'
import { useAuth } from '@/features/auth/use-auth'
import { fetchJson } from '@/api/client'
import { DashboardPageHeader } from '@/shared/components/dashboard-page-header'
import { LoadingIndicator } from '@/shared/components/loading-indicator'
import { canAccessRoute } from '@/shared/lib/role-guard'
import { Pagination } from '@/shared/components/pagination'
import { Button } from '@/shared/ui/button'
import { Card, CardHeader, CardTitle, CardContent } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Table, TableHead, TableHeader, TableRow, TableBody, TableCell } from '@/shared/ui/table'
import { DepartmentPicker } from '@/features/overview/department-picker'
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

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function DataTable({ columns, rows }: { columns: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c} scope="col" className="whitespace-nowrap">
              {c}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.key}>
            {r.cells.map((cell, i) => (
              <TableCell key={columns[i]} className="tabular-nums">
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Bars({
  rows,
  percentage = false,
}: {
  rows: { key: string; label: string; value: number }[]
  percentage?: boolean
}) {
  const { t } = useTranslation()
  const max = Math.max(1, ...rows.map((r) => r.value))
  const sum = rows.reduce((n, r) => n + r.value, 0)
  if (!sum) return <p className="text-sm text-muted-foreground">{t('skillOverview.noActivity')}</p>
  return (
    <ul className="max-h-72 space-y-3 overflow-auto">
      {rows
        .filter((r) => r.value > 0)
        .map((r) => (
          <li key={r.key}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span>{r.label}</span>
              <span className="tabular-nums">
                {percentage ? `${((100 * r.value) / sum).toFixed(1)}%` : r.value.toLocaleString()}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(100 * r.value) / (percentage ? sum : max)}%` }}
              />
            </div>
          </li>
        ))}
    </ul>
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
  const [page, setPage] = useState(0)
  const stats = useMemo(() => summarize(data, scope, period), [data, scope, period])
  const tree = useMemo(() => departments(data), [data])
  const label = (id: string) =>
    id === ROOT
      ? t('skillOverview.direct')
      : id === UNASSIGNED
        ? t('skillOverview.unassigned')
        : (tree.items.get(id)?.name ?? t('skillOverview.all'))
  const name = (id: string) =>
    id === scope && [...tree.items.values()].some((d) => d.parentId === scope) && tree.items.has(id)
      ? t('skillOverview.direct')
      : label(id)
  const m = stats.total
  const metrics = [
    { key: 'submissions', value: m.submissions, icon: Upload },
    { key: 'contributors', value: m.contributors, icon: Users },
    { key: 'first', value: m.first, icon: Send },
    { key: 'pending', value: m.pending, icon: ClipboardList },
    {
      key: 'age',
      value: stats.age === null ? '—' : t('skillOverview.days', { count: stats.age }),
      icon: Clock,
    },
    { key: 'inventory', value: m.inventory, icon: Boxes },
    { key: 'lifetime', value: m.lifetime, icon: Download },
  ]
  const branchRows = stats.rows.map(([id, v]) => ({ key: id, label: name(id), stats: v }))
  const pageCount = Math.ceil(stats.people.length / 5)
  const currentPage = Math.max(0, Math.min(page, pageCount - 1))
  const personRows = stats.people
    .slice(currentPage * 5, currentPage * 5 + 5)
    .map((p) => ({ key: p.id!, cells: [p.name, label(p.department!), p.submissions, p.lastSubmission] }))
  return (
    <>
      <div className="text-sm text-muted-foreground">
        {[
          t('skillOverview.all'),
          ...(tree.items.has(scope) ? tree.path(scope).map(label) : scope === ALL ? [] : [label(scope)]),
        ].join(' / ')}{' '}
        · {period.start} – {period.end}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {metrics.map(({ key, value, icon: Icon }) => (
          <Card className="p-4" key={key}>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon size={16} aria-hidden="true" />
              {t(`skillOverview.${key}`)}
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</p>
          </Card>
        ))}
      </div>
      <Panel title={t('skillOverview.departmentStats')}>
        <DataTable
          columns={['department', 'submissions', 'contributors', 'first', 'inventory', 'lifetime'].map((k) =>
            t(`skillOverview.${k}`),
          )}
          rows={branchRows.map(({ key, label: rowName, stats: v }) => ({
            key,
            cells: [
              key === scope ? (
                rowName
              ) : (
                <Button variant="link" size="sm" className="px-0" onClick={() => changeScope(key)}>
                  {rowName}
                </Button>
              ),
              v.submissions,
              v.contributors,
              v.first,
              v.inventory,
              v.lifetime,
            ],
          }))}
        />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('skillOverview.bySubmissions')}>
          <Bars rows={branchRows.map((r) => ({ ...r, value: r.stats.submissions }))} />
        </Panel>
        <Panel title={t('skillOverview.byDownloads')}>
          <Bars percentage rows={branchRows.map((r) => ({ ...r, value: r.stats.lifetime }))} />
        </Panel>
      </div>
      <Panel title={t('skillOverview.people')}>
        {personRows.length ? (
          <>
            <DataTable
              columns={['person', 'department', 'submissions', 'lastSubmission'].map((k) =>
                t(`skillOverview.${k}`),
              )}
              rows={personRows}
            />
            <Pagination compact page={currentPage} totalPages={pageCount} onPageChange={setPage} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t('skillOverview.noSubmissions')}</p>
        )}
      </Panel>
      <Panel title={t('skillOverview.top')}>
        <Bars rows={stats.top.map((s) => ({ key: s.id, label: s.name, value: s.count }))} />
      </Panel>
    </>
  )
}

export function SkillOverviewPage() {
  const { t } = useTranslation()
  const { user, isLoading } = useAuth()
  if (isLoading) return <LoadingIndicator />
  if (!user) return null
  if (!canAccessRoute(user.platformRoles, ['AUDITOR', 'SUPER_ADMIN'])) {
    return <DashboardPageHeader title={t('skillOverview.title')} subtitle={t('skillOverview.accessRequired')} />
  }
  return <DepartmentStatistics userId={user.userId} />
}

function DepartmentStatistics({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const [period, setPeriod] = useState(() => preset('week'))
  const [draft, setDraft] = useState(period)
  const [scope, setScope] = useState(ALL)
  const [draftScope, setDraftScope] = useState(ALL)
  const query = useQuery({
    queryKey: ['admin', 'skill-overview', userId, period],
    queryFn: ({ signal }) =>
      fetchJson<Overview>(`/api/v1/admin/skill-overview?${new URLSearchParams(period)}`, { signal }),
    staleTime: 60_000,
    retry: false,
  })
  const applyScope = (id: string) => {
    setScope(id)
    setDraftScope(id)
  }
  const today = todayInShanghai()
  const anniversary = new Date(draft.start || today)
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1)
  if (draft.start.endsWith('-02-29')) anniversary.setUTCDate(0)
  const valid =
    draft.start >= '2000-01-01' &&
    draft.start <= draft.end &&
    draft.end <= today &&
    Date.parse(draft.end) <= anniversary.getTime()
  return (
    <section className="mx-auto w-full max-w-screen-2xl space-y-5">
      <DashboardPageHeader title={t('skillOverview.title')} subtitle={t('skillOverview.description')} />
      <Card className="p-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) {
              setPeriod(draft)
              applyScope(draftScope)
              if (period.start === draft.start && period.end === draft.end) void query.refetch()
            }
          }}
        >
          <DepartmentPicker data={query.data} value={draftScope} onChange={setDraftScope} />
          {(['start', 'end'] as const).map((k) => (
            <label key={k} className="grid gap-1 text-sm">
              {t(`skillOverview.${k}`)}
              <Input
                type="date"
                required
                min={k === 'end' ? draft.start : '2000-01-01'}
                max={today}
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
          <Button type="submit" disabled={!valid || query.isFetching}>
            {t('skillOverview.apply')}
          </Button>
          <div className="flex w-full flex-wrap items-center gap-2">
            {(['week', 'lastWeek', 'month'] as const).map((k) => (
              <Button size="xs" variant="outline" key={k} type="button" onClick={() => setDraft(preset(k))}>
                {t(`skillOverview.${k}`)}
              </Button>
            ))}
            {!valid && <span className="text-sm text-destructive">{t('skillOverview.invalid')}</span>}
          </div>
        </form>
      </Card>
      {query.isError ? (
        <Card role="alert" className="space-y-2 p-4">
          <p>{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t('skillOverview.retry')}
          </Button>
        </Card>
      ) : query.data ? (
        <Results
          key={`${scope}-${period.start}-${period.end}`}
          data={query.data}
          scope={scope}
          period={period}
          changeScope={applyScope}
        />
      ) : (
        <div
          role="status"
          aria-label={t('skillOverview.title')}
          className="h-32 animate-pulse rounded-lg bg-muted"
        />
      )}
    </section>
  )
}
