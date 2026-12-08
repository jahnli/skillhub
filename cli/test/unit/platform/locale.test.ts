import { describe, expect, mock, test } from 'bun:test'
import { readSystemLocale, resolveLanguage } from '../../../src/platform/locale'

describe('output language', () => {
  test.each(['zh', 'zh-CN', 'zh_TW.UTF-8', 'zh-Hans-CN', 'ZH_hk'])('recognizes Chinese locale %s', locale => {
    expect(resolveLanguage(undefined, { env: { LANG: locale } })).toBe('zh')
  })

  test('explicit flag overrides environment, and auto bypasses the app override', () => {
    expect(resolveLanguage('en', { env: { AI_ASSET_LANG: 'zh', LC_ALL: 'zh_CN.UTF-8' } })).toBe('en')
    expect(resolveLanguage('auto', { env: { AI_ASSET_LANG: 'zh', LANG: 'en_US.UTF-8' } })).toBe('en')
    expect(resolveLanguage(undefined, { env: { AI_ASSET_LANG: 'zh', LC_ALL: 'C' } })).toBe('zh')
  })

  test('locale categories override LANG, including C/POSIX', () => {
    const systemLocale = mock(() => 'zh-CN')
    expect(resolveLanguage(undefined, { env: { LC_ALL: 'C.UTF-8', LC_MESSAGES: 'zh_CN.UTF-8', LANG: 'zh_CN.UTF-8' }, systemLocale })).toBe('en')
    expect(resolveLanguage(undefined, { env: { LC_MESSAGES: 'en_US.UTF-8', LANG: 'zh_CN.UTF-8' }, systemLocale })).toBe('en')
    expect(resolveLanguage(undefined, { env: { LC_ALL: ' ', LC_MESSAGES: 'zh_CN.UTF-8' }, systemLocale })).toBe('zh')
    expect(systemLocale).not.toHaveBeenCalled()
  })

  test('uses the OS with no explicit locale and falls back to English on failure', () => {
    expect(resolveLanguage(undefined, { env: {}, systemLocale: () => 'zh-CN' })).toBe('zh')
    expect(resolveLanguage(undefined, { env: {}, systemLocale: () => 'de-DE' })).toBe('en')
    expect(resolveLanguage(undefined, { env: {}, systemLocale: () => { throw new Error('unavailable') } })).toBe('en')
    expect(resolveLanguage(undefined, { env: { AI_ASSET_LANG: 'unsupported', LANG: 'zh' } })).toBe('en')
  })

  test('reads Windows user UI culture using fixed arguments', () => {
    const read = mock(() => 'zh-CN\r\n')
    expect(readSystemLocale('win32', read)).toBe('zh-CN')
    expect(read).toHaveBeenCalledWith('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', '(Get-UICulture).Name'])
  })

  test('uses the first macOS UI language and handles unavailable system tools', () => {
    expect(readSystemLocale('darwin', () => '(\n "zh-Hans-CN",\n "en-US"\n)')).toBe('zh-Hans-CN')
    expect(readSystemLocale('win32', () => { throw new Error('missing') }, () => 'en-US')).toBe('en-US')
    expect(readSystemLocale('linux', () => { throw new Error('must not launch') }, () => 'zh-CN')).toBe('zh-CN')
  })
})
