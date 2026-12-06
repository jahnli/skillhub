/** @vitest-environment jsdom */
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { VersionBumpSelect, type VersionBump } from './version-bump-select'
import zh from '@/i18n/locales/zh.json'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key.split('.').slice(1).reduce<unknown>((value, part) =>
    value && typeof value === 'object' ? Reflect.get(value, part) : key, zh.versionBump) }),
}))

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.setPointerCapture = vi.fn()
  Element.prototype.releasePointerCapture = vi.fn()
})
afterEach(cleanup)

function Form({ disabled = false }: { disabled?: boolean }) {
  const [value, setValue] = useState<VersionBump>('PATCH')
  return <VersionBumpSelect value={value} onChange={setValue} disabled={disabled} />
}

describe('version change choice', () => {
  it('explains every option before selection and retains the selected explanation', async () => {
    render(<Form />)
    const trigger = screen.getByRole('combobox', { name: zh.versionBump.label })
    expect(trigger.textContent).toContain(zh.versionBump.PATCH.label)
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    for (const choice of ['PATCH', 'MINOR', 'MAJOR'] as const) {
      const option = await screen.findByRole('option', { name: new RegExp(choice) })
      expect(within(option).getByText(zh.versionBump[choice].example)).toBeTruthy()
    }
    fireEvent.click(screen.getByRole('option', { name: /删除能力/ }))
    expect(trigger.textContent).toContain(zh.versionBump.MAJOR.label)
    expect(screen.getByText(zh.versionBump.MAJOR.description)).toBeTruthy()
    expect(screen.getByText(zh.versionBump.MAJOR.example)).toBeTruthy()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.queryByText(zh.versionBump.systemHelp)).toBeNull()
  })

  it('disables changes during publication', () => {
    render(<Form disabled />)
    expect((screen.getByRole('combobox') as HTMLButtonElement).disabled).toBe(true)
  })
})
