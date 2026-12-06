import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'

export async function expectTooltip(trigger: HTMLElement, text: string) {
  expect(trigger.hasAttribute('title')).toBe(false)
  fireEvent.focus(trigger)
  const tooltip = await screen.findByRole('tooltip')
  expect(tooltip.textContent).toBe(text)
  expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id)
  fireEvent.blur(trigger)
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
}
