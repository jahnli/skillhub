// @vitest-environment jsdom
import { createRef } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tooltip, TooltipProvider } from './tooltip'
import { Button } from './button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu'
import { expectTooltip } from './tooltip.test-utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
})

describe('Tooltip', () => {
  it('exposes full text on keyboard focus without adding a layout wrapper', async () => {
    const { container } = render(<Tooltip text="Full description"><p className="truncate">Description</p></Tooltip>)
    const trigger = screen.getByText('Description')
    expect(container.firstElementChild).toBe(trigger)
    expect(trigger.tabIndex).toBe(0)
    await expectTooltip(trigger, 'Full description')
  })

  it('waits before showing a hover hint and dismisses it with Escape', async () => {
    vi.useFakeTimers()
    render(<Tooltip text="Hover hint"><button>Hover</button></Tooltip>)
    const trigger = screen.getByRole('button')
    fireEvent.pointerMove(trigger, { pointerType: 'mouse' })
    expect(screen.queryByRole('tooltip')).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(399))
    expect(screen.queryByRole('tooltip')).toBeNull()
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(screen.getByRole('tooltip').textContent).toBe('Hover hint')
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it.each(['horizontal', 'vertical'] as const)('detects %s truncation when requested', async direction => {
    render(<Tooltip text="Full text" onlyWhenTruncated><span>Short text</span></Tooltip>)
    const trigger = screen.getByText('Short text')
    fireEvent.focus(trigger)
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.blur(trigger)
    Object.defineProperties(trigger, direction === 'horizontal'
      ? { scrollWidth: { value: 200 }, clientWidth: { value: 100 } }
      : { scrollHeight: { value: 100 }, clientHeight: { value: 40 } })
    await expectTooltip(trigger, 'Full text')
  })

  it('does not add a focus stop or tooltip for empty hints', () => {
    render(<Tooltip text="   "><span>No hint</span></Tooltip>)
    const trigger = screen.getByText('No hint')
    expect(trigger.tabIndex).toBe(-1)
    fireEvent.focus(trigger)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('keeps disabled actions disabled while their hint remains reachable', async () => {
    const click = vi.fn(), parentClick = vi.fn()
    render(<div onClick={parentClick}><Tooltip text="Unavailable"><Button disabled onClick={click}>Save</Button></Tooltip></div>)
    const button = screen.getByRole('button') as HTMLButtonElement
    expect(button.disabled).toBe(true)
    const trigger = button.parentElement!
    await expectTooltip(trigger, 'Unavailable')
    fireEvent.click(button)
    fireEvent.click(trigger)
    expect(click).not.toHaveBeenCalled()
    expect(parentClick).not.toHaveBeenCalled()
  })

  it('composes with a menu trigger and preserves its ref, label and actions', async () => {
    const ref = createRef<HTMLButtonElement>(), select = vi.fn()
    render(<TooltipProvider><DropdownMenu><Tooltip text="More actions"><DropdownMenuTrigger asChild><Button ref={ref} aria-label="Actions">…</Button></DropdownMenuTrigger></Tooltip><DropdownMenuContent><DropdownMenuItem onSelect={select}>Edit</DropdownMenuItem></DropdownMenuContent></DropdownMenu></TooltipProvider>)
    const trigger = screen.getByRole('button', { name: 'Actions' })
    expect(ref.current).toBe(trigger)
    await expectTooltip(trigger, 'More actions')
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }))
    expect(select).toHaveBeenCalledOnce()
  })

  it('keeps card navigation on the trigger but prevents portal clicks from opening it', async () => {
    const navigate = vi.fn()
    render(<div onClick={navigate}><Tooltip text="Full summary"><p>Summary</p></Tooltip></div>)
    const trigger = screen.getByText('Summary')
    fireEvent.focus(trigger)
    const tooltip = await screen.findByRole('tooltip')
    fireEvent.click(tooltip)
    expect(navigate).not.toHaveBeenCalled()
    fireEvent.blur(trigger)
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
    fireEvent.click(trigger)
    expect(navigate).toHaveBeenCalledOnce()
  })

  it('shows option hints without breaking Select keyboard selection and focus restoration', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const select = vi.fn()
    render(<Select defaultValue="one" onValueChange={select}><SelectTrigger aria-label="Scope"><SelectValue /></SelectTrigger><SelectContent>
      <SelectItem value="one">One</SelectItem>
      <Tooltip text="Full scope name"><SelectItem value="two">Two</SelectItem></Tooltip>
    </SelectContent></Select>)
    const trigger = screen.getByRole('combobox')
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement?.textContent).toBe('One'))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Two'))
    expect((await screen.findByRole('tooltip')).textContent).toBe('Full scope name')
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' })
    expect(select).toHaveBeenCalledWith('two')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})
