import { readSystemLocale, resolveLanguage, type Language } from '../platform/locale'
import { messages } from './messages'
import { diagnosticMessages } from './diagnostic-messages'

let override: string | undefined
let systemLocale: string | undefined

export function setLanguageOverride(value: string | undefined): void {
  override = value
}

export function outputLanguage(): Language {
  return resolveLanguage(override, {
    systemLocale: () => (systemLocale ??= readSystemLocale())
  })
}

function interpolate(template: string, values: readonly unknown[]): string {
  return template.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    Number(index) < values.length ? String(values[Number(index)] ?? '') : placeholder)
}

/** Use explicit templates for presentation text; values stay verbatim. */
export function translate(template: string, ...values: unknown[]): string {
  return interpolate(outputLanguage() === 'zh' ? messages[template] ?? template : template, values)
}

interface DiagnosticTemplate {
  pattern: RegExp
  indexes: number[]
  target: string
}

function patternFor(source: string, target: string): DiagnosticTemplate {
  const indexes: number[] = []
  let cursor = 0
  let pattern = '^'
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const match of source.matchAll(/\{(\d+)\}/g)) {
    pattern += escape(source.slice(cursor, match.index)) + '([\\s\\S]*?)'
    indexes.push(Number(match[1]))
    cursor = match.index! + match[0].length
  }
  pattern += escape(source.slice(cursor)) + '(?![\\s\\S])'
  return { pattern: new RegExp(pattern), indexes, target }
}

const diagnosticTemplates = (['en', 'zh'] as const).reduce((result, language) => {
  result[language] = Object.entries(diagnosticMessages)
    .sort(([left], [right]) => right.replace(/\{\d+\}/g, '').length - left.replace(/\{\d+\}/g, '').length)
    .map(([en, zh]) => patternFor(language === 'zh' ? en : zh, language === 'zh' ? zh : en))
  return result
}, {} as Record<Language, DiagnosticTemplate[]>)

/**
 * Services keep canonical diagnostics for JSON and callers. At the human
 * presentation boundary, match only complete, registered diagnostic templates.
 * Do not apply this to stdout as a whole, paths, descriptions or other user data.
 */
export function translateDiagnostic(message: string, language: Language = outputLanguage()): string {
  for (const { pattern, indexes, target } of diagnosticTemplates[language]) {
    const match = pattern.exec(message)
    if (!match) continue
    const values: unknown[] = []
    indexes.forEach((index, position) => { values[index] = match[position + 1] })
    return interpolate(target, values)
  }
  return message
}
