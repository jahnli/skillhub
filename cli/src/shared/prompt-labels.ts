import { outputLanguage, translate } from './i18n'

/** prompts exposes these labels at runtime; its confirm labels are missing from @types/prompts. */
export function promptLabels(type: 'select' | 'multiselect' | 'confirm') {
  if (outputLanguage() === 'en') return {}
  if (type === 'confirm') return { yes: translate('yes'), no: translate('no') }
  if (type === 'select') return {
    hint: translate('- Use arrow-keys. Return to submit.'),
    warn: translate('- This option is disabled')
  }
  return { instructions: translate('\nInstructions:\n    ↑/↓: Highlight option\n    ←/→/[space]: Toggle selection\n    a: Toggle all\n    enter/return: Complete answer') }
}
