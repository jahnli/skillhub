import type { components } from '@/api/generated/schema'

export type Overview = components['schemas']['SkillOverview']
export const ALL = 'all'
export const UNASSIGNED = 'unassigned'
export const ROOT = '0'
const DAY = 86400000
export const todayInShanghai = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
const shift = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)
export type Period = { start: string; end: string }
export function preset(key: 'week' | 'lastWeek' | 'month', today = todayInShanghai()): Period {
  const monday = shift(today, -((new Date(today).getUTCDay() + 6) % 7))
  if (key === 'lastWeek') return { start: shift(monday, -7), end: shift(monday, -1) }
  return { start: key === 'week' ? monday : shift(today, -29), end: today }
}

export function departments(data: Overview) {
  const items = new Map((data.departments ?? []).map((d) => [d.id!, d]))
  function path(id: string) {
    const result: string[] = []
    const seen = new Set<string>()
    while (items.has(id) && !seen.has(id)) {
      seen.add(id)
      result.unshift(id)
      id = items.get(id)!.parentId!
    }
    return result
  }
  return { items, path }
}

export function summarize(data: Overview, scope: string, period: Period, today = todayInShanghai()) {
  const tree = departments(data)
  // Each member has one reporting department. Root-level employees and unmatched accounts stay distinct.
  const branch = (id: string) => {
    const path = tree.path(id)
    if (scope === ALL) return path[0] ?? id
    if (scope === id) return id
    const index = path.indexOf(scope)
    return index < 0 ? undefined : path[index + 1]
  }
  const children = new Set([...tree.items.keys()].filter((id) => branch(id) === id && id !== scope))
  const people = (data.contributors ?? []).filter((p) => branch(p.department!) !== undefined)
  const skills = (data.skills ?? []).filter((s) => branch(s.department!) !== undefined)
  const empty = () => ({
    submissions: 0,
    contributors: 0,
    inventory: 0,
    first: 0,
    lifetime: 0,
    downloads: 0,
    covered: 0,
    pending: 0,
    oldest: null as string | null,
  })
  const total = empty()
  const rows = new Map([...children].map((id) => [id, empty()]))
  if (children.size === 0 && scope !== ALL) rows.set(scope, empty())
  const buckets = (id: string) => {
    const group = branch(id)!
    if (!rows.has(group)) rows.set(group, empty())
    return [total, rows.get(group)!]
  }
  for (const p of people)
    for (const m of buckets(p.department!)) {
      m.submissions += p.submissions!
      m.contributors += Number(p.submissions! > 0)
      m.pending += p.pending!
      if (p.oldestPending && (!m.oldest || p.oldestPending < m.oldest)) m.oldest = p.oldestPending
    }
  const dailyComplete = !!data.downloadsAvailableFrom && period.start >= data.downloadsAvailableFrom
  const available = dailyComplete || Array.isArray(data.historicalDownloads)
  const skillIds = new Set(skills.map((s) => s.id))
  const counts = new Map<string, number>()
  const daily = new Map<string, number>()
  for (const row of data.dailyDownloads ?? []) {
    if (!row.day || !row.skillId || !skillIds.has(row.skillId)) continue
    if (row.day < period.start || row.day > period.end) continue
    const count = row.downloads ?? 0
    counts.set(row.skillId, (counts.get(row.skillId) ?? 0) + count)
    daily.set(row.day, (daily.get(row.day) ?? 0) + count)
  }
  for (const { skillId, earliestDay, latestDay, downloads } of data.historicalDownloads ?? []) {
    if (!skillId || !skillIds.has(skillId) || !earliestDay || !latestDay || !downloads) continue
    // Count a historical download only when its entire possible date range is in the period.
    if (earliestDay < period.start || latestDay > period.end) continue
    counts.set(skillId, (counts.get(skillId) ?? 0) + downloads)
  }
  for (const s of skills) {
    const count = counts.get(s.id!) ?? 0
    for (const m of buckets(s.department!)) {
      m.inventory++
      m.first += Number(
        !!s.firstPublished && s.firstPublished >= period.start && s.firstPublished <= period.end,
      )
      m.lifetime += s.lifetimeDownloads!
      m.downloads += count
      m.covered += Number(count > 0)
    }
  }
  const trend = []
  if (data.downloadsAvailableFrom) {
    const first = period.start > data.downloadsAvailableFrom ? period.start : data.downloadsAvailableFrom
    for (let day = first; day <= period.end; day = shift(day, 1)) {
      trend.push({ day, value: daily.get(day) ?? 0 })
    }
  }
  return {
    total,
    available,
    dailyComplete,
    trend,
    rows: [...rows].sort(
      (a, b) =>
        b[1].submissions - a[1].submissions || b[1].downloads - a[1].downloads || a[0].localeCompare(b[0]),
    ),
    people: people
      .filter((p) => p.submissions! > 0)
      .sort(
        (a, b) =>
          b.submissions! - a.submissions! ||
          b.lastSubmission!.localeCompare(a.lastSubmission!) ||
          a.id!.localeCompare(b.id!),
      ),
    top: skills
      .map((s) => ({ id: s.id!, name: s.name!, count: counts.get(s.id!) ?? 0 }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
      .slice(0, 5),
    age: total.oldest ? Math.floor((Date.parse(today) - Date.parse(total.oldest)) / DAY) : null,
  }
}
