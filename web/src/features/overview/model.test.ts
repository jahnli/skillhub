import { describe, expect, it } from 'vitest'
import { ALL, preset, summarize, type Overview } from './model'

const period = { start: '2026-12-07', end: '2026-12-11' }
const data: Overview = {
  departments: [
    { id: 'a', parentId: '0', name: 'A' },
    { id: 'b', parentId: 'a', name: 'B' },
  ],
  contributors: [
    {
      id: 'u1',
      department: 'a',
      submissions: 2,
      pending: 1,
      oldestPending: '2026-12-03',
      lastSubmission: '2026-12-10',
    },
    { id: 'u2', department: 'b', submissions: 0, pending: 1, oldestPending: '2026-12-02' },
    { id: 'u3', department: 'unassigned', submissions: 1, pending: 0, lastSubmission: '2026-12-09' },
  ],
  downloadsAvailableFrom: '2026-12-01',
  dailyDownloads: [{ skillId: 's', day: period.end, downloads: 2 }],
  skills: [{ id: 's', department: 'b', name: 'S', lifetimeDownloads: 7, firstPublished: period.start }],
}

describe('department overview', () => {
  it('rolls descendants up once and keeps direct and unassigned members separate', () => {
    const all = summarize(data, ALL, period, period.end)
    expect(all.total).toMatchObject({ submissions: 3, contributors: 2, first: 1, lifetime: 7, pending: 2 })
    expect(all.rows.map(([id]) => id)).toEqual(['a', 'unassigned'])
    const division = summarize(data, 'a', period, period.end)
    expect(division.rows.map(([id, r]) => [id, r.submissions, r.lifetime])).toEqual([
      ['a', 2, 0],
      ['b', 0, 7],
    ])
    expect(division.people.map((p) => p.id)).toEqual(['u1'])
    expect(division.total).toMatchObject({ downloads: 2, covered: 1, lifetime: 7 })
    expect(division.trend.map((r) => r.value)).toEqual([0, 0, 0, 0, 2])
    expect(division.age).toBe(9)
    expect(division.top).toEqual([{ id: 's', name: 'S', count: 2 }])
  })
  it('includes every selected date and zero-fills gaps before and after recorded downloads', () => {
    const stats = summarize({ ...data, downloadsAvailableFrom: '2026-12-12', dailyDownloads: [
      { skillId: 's', day: '2026-12-08', downloads: 3 },
      { skillId: 's', day: '2026-12-12', downloads: 4 },
    ] }, ALL, period)
    expect(stats.trend).toEqual([
      { day: '2026-12-07', value: 0 },
      { day: '2026-12-08', value: 3 },
      { day: '2026-12-09', value: 0 },
      { day: '2026-12-10', value: 0 },
      { day: '2026-12-11', value: 0 },
    ])
    expect(stats.available).toBe(false)
    expect(stats.top).toEqual([{ id: 's', name: 'S', count: 3 }])
    expect(stats.rows.find(([id]) => id === 'a')?.[1].downloads).toBe(3)
  })
  it('draws a zero trend for an empty range even without a collection start date', () => {
    const empty = { ...data, downloadsAvailableFrom: undefined, dailyDownloads: [] }
    expect(summarize(empty, ALL, period).trend.map(r => r.value)).toEqual([0, 0, 0, 0, 0])
    expect(summarize(empty, ALL, { start: period.end, end: period.end }).trend).toEqual([
      { day: period.end, value: 0 },
    ])
  })
  it('uses Monday through Sunday across the year boundary', () => {
    expect(preset('lastWeek', '2026-01-05')).toEqual({ start: '2025-12-29', end: '2026-01-04' })
  })
})
