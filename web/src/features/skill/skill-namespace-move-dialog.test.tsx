/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { skillLifecycleApi } from '@/api/client'
import { SkillNamespaceMoveDialog } from './skill-namespace-move-dialog'

vi.mock('@/api/client', () => ({
  skillLifecycleApi: { namespaceMoveTargets: vi.fn(), moveNamespace: vi.fn() },
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/shared/lib/toast', () => ({ toast: { success: vi.fn() } }))

afterEach(() => {
  cleanup()
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
})

it('lists only allowed destinations and sends the original namespace keys when moving a skill', async () => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
  vi.mocked(skillLifecycleApi.namespaceMoveTargets).mockResolvedValue([
    { slug: 'semi', displayName: 'Global' },
    { slug: 'hr', displayName: 'HR' },
    { slug: 'eed', displayName: 'Engineering' },
  ])
  vi.mocked(skillLifecycleApi.moveNamespace).mockResolvedValue(undefined)
  const onMoved = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SkillNamespaceMoveDialog skillId={42} namespace="hr" slug="notes" onMoved={onMoved} />
    </QueryClientProvider>,
  )
  expect(skillLifecycleApi.namespaceMoveTargets).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'skillNamespaceMove.title' }))
  const trigger = await screen.findByRole('combobox', { name: 'skillNamespaceMove.target' })
  expect(skillLifecycleApi.namespaceMoveTargets).toHaveBeenCalledWith(42)
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const option = await screen.findByRole('option', { name: 'Engineering @semi/eed' })
  expect(screen.getAllByRole('option')).toHaveLength(1)
  fireEvent.click(option)
  expect(trigger.textContent).toBe('Engineering @semi/eed')
  fireEvent.click(screen.getByRole('button', { name: 'skillNamespaceMove.confirm' }))
  await waitFor(() => expect(onMoved).toHaveBeenCalledWith('eed'))
  expect(skillLifecycleApi.moveNamespace).toHaveBeenCalledWith(42, { source: 'hr', target: 'eed' })
})
