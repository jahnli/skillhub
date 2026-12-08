import { afterEach, expect, test } from 'bun:test'
import { setLanguageOverride, translate, translateDiagnostic } from '../../../src/shared/i18n'
import { diagnosticMessages } from '../../../src/shared/diagnostic-messages'
import { messages } from '../../../src/shared/messages'
import { renderError } from '../../../src/shared/output'
import { CliError } from '../../../src/shared/errors'
import { promptLabels } from '../../../src/shared/prompt-labels'

afterEach(() => setLanguageOverride(undefined))

test('formats human messages without translating or re-interpolating user values', () => {
  setLanguageOverride('zh')
  expect(translate('Removed {0} from {1} ({2})', 'No skills installed.', 'C:\\work\\{0} $&', 'codex'))
    .toBe('已从 C:\\work\\{0} $& 移除 No skills installed.（codex）')
  expect(translateDiagnostic('path not found: C:\\work\\{0} $&')).toBe('路径不存在：C:\\work\\{0} $&')
  expect(translateDiagnostic('Server says: custom error 中文')).toBe('Server says: custom error 中文')
})

test('human errors localize messages and hints while JSON retains canonical data', () => {
  setLanguageOverride('zh')
  const error = new CliError('registry unreachable', 3, { registry: 'https://example.test/Warning:', requestId: 'request-{0}', next: 'check network or pass --registry' })
  expect(renderError(error, false)).toBe('错误：无法连接注册中心\n注册中心：https://example.test/Warning:\n请求 ID：request-{0}\n请检查网络，或使用 --registry 指定注册中心')
  expect(JSON.parse(renderError(error, true))).toEqual({ ok: false, message: 'registry unreachable', exitCode: 3, details: error.details })
  expect(error.message).toBe('registry unreachable')
})

test('English output translates the existing Chinese credential hint', () => {
  const url = 'https://example.test/registry'
  expect(translateDiagnostic(`尚未配置此注册中心的登录凭证。请运行 \`npx @semi-ai/asset@latest login --registry ${url}\` 登录后重试。若仍提示无权访问，请检查当前账号对此技能或命名空间的访问权限。`, 'en'))
    .toContain(`Run \`npx @semi-ai/asset@latest login --registry ${url}\` to sign in and retry.`)
})

test('Chinese prompt instructions preserve keyboard behavior', () => {
  setLanguageOverride('zh')
  expect(promptLabels('select').hint).toContain('回车')
  expect(promptLabels('multiselect').instructions).toContain('a：全选或取消全选')
  expect(promptLabels('confirm')).toEqual({ yes: '是', no: '否' })
})

test('all translation templates preserve their interpolation parameters', () => {
  const parameters = (text: string) => [...new Set(text.match(/\{\d+\}/g) ?? [])].sort()
  for (const [en, zh] of Object.entries({ ...messages, ...diagnosticMessages })) {
    expect(parameters(zh), en).toEqual(parameters(en))
  }
})
