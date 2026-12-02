import { describe, expect, it } from 'vitest'
import en from './locales/en.json'
import ko from './locales/ko.json'
import ru from './locales/ru.json'
import zh from './locales/zh.json'

function suiteKeys(locale: { suite: object }) {
  const pluralSuffix = /_(zero|one|two|few|many|other)$/
  const keys = Object.keys(locale.suite).map(key => key.replace(pluralSuffix, '_plural'))
  return [...new Set(keys)].sort()
}

describe('suite locales', () => {
  it('keeps Suite keys aligned in every supported locale', () => {
    const expected = suiteKeys(zh)
    expect(suiteKeys(en)).toEqual(expected)
    expect(suiteKeys(ru)).toEqual(expected)
    expect(en.nav.suites).toBeTruthy()
    expect(ru.nav.suites).toBeTruthy()
    expect(zh.nav.suites).toBeTruthy()
    expect(suiteKeys(ko)).toEqual(expected)
    expect(ko.nav.suites).toBeTruthy()
  })
})

describe('skill count locales', () => {
  it.each([
    ['search.results', '1 skill found', '2 skills found'],
    ['search.market.allLoaded', '1 skill displayed', 'All 2 skills displayed'],
    ['reviews.syncGroupCount', '1 skill', '2 skills'],
    ['skillDetail.suiteEntryMemberCount', 'View complete suite (1 skill)', 'View complete suite (2 skills)'],
    ['suite.memberInformation', 'Members (1 skill)', 'Members (2 skills)'],
    ['recommendations.skillCount', '1 skill', '2 skills'],
    ['recommendations.resultCount', '1 skill', '2 skills'],
  ])('selects the singular and plural translations for %s', async (key, singular, plural) => {
    const i18n = (await import('./config')).default
    const t = i18n.getFixedT('en')
    expect(t(key, { count: 1 })).toBe(singular)
    expect(t(key, { count: 2 })).toBe(plural)
  })

  it('uses the correct locale for zero, one and multiple skills', async () => {
    const i18n = (await import('./config')).default
    const counts = [0, 1, 2, 5]
    const translations = (locale: string) => counts.map(count => i18n.getFixedT(locale)('recommendations.skillCount', { count }))
    expect(translations('en')).toEqual(['0 skills', '1 skill', '2 skills', '5 skills'])
    expect(translations('zh')).toEqual(['0 个 Skill', '1 个 Skill', '2 个 Skill', '5 个 Skill'])
    expect(translations('ko')).toEqual(['스킬 0개', '스킬 1개', '스킬 2개', '스킬 5개'])
    expect(translations('ru')).toEqual(['0 навыков', '1 навык', '2 навыка', '5 навыков'])
  })
})
