/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { afterEach, expect, it, vi } from 'vitest'
import en from '@/i18n/locales/en.json'
import { DepartmentPicker } from './department-picker'
import { ALL, ROOT, UNASSIGNED } from './model'

const data = {
  departments: [
    { id: 'tools', parentId: 'engineering', name: 'Tools' },
    { id: 'engineering', parentId: ROOT, name: 'Engineering' },
    { id: 'sales', parentId: 'missing', name: 'Sales' },
    { id: 'other', parentId: 'sales', name: 'Tools' },
  ],
}

afterEach(cleanup)

async function renderPicker(value = ALL) {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { translation: en } } })
  const onChange = vi.fn()
  const picker = (id: string) => (
    <I18nextProvider i18n={i18n}>
      <DepartmentPicker data={data} value={id} onChange={onChange} />
    </I18nextProvider>
  )
  const { rerender } = render(picker(value))
  const trigger = screen.getByRole('button')
  fireEvent.click(trigger)
  await screen.findByRole('textbox')
  return { trigger, onChange, select: (id: string) => rerender(picker(id)) }
}

it('distinguishes same-name departments by path and follows the controlled scope', async () => {
  const { trigger, onChange, select } = await renderPicker()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'tools' } })
  fireEvent.click(screen.getByRole('button', { name: /Tools.*All departments \/ Engineering/ }))
  expect(onChange).toHaveBeenCalledWith('tools')
  select('other')
  expect(trigger.textContent).toBe('All departments / Sales / Tools')
})

it.each([
  ['Direct members', ROOT],
  ['Unassigned', UNASSIGNED],
  ['All departments', ALL],
  ['Engineering', 'engineering'],
])('keeps %s selectable as its own scope', async (label, id) => {
  const { onChange } = await renderPicker('tools')
  fireEvent.click(screen.getByRole('button', { name: label }))
  expect(onChange).toHaveBeenCalledWith(id)
})
