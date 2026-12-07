/** @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast as sonnerToast } from 'sonner'
import { CENTER_TOASTER_ID, centeredToastOptions, toast } from '@/shared/lib/toast'
import { PORTAL_ROOT_ID } from '@/shared/lib/portal-container'
import { Toaster } from './toaster'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => ({
    'dialog.close': '关闭',
    'notification.title': '通知',
  })[key] ?? key }),
}))

async function advanceTime(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

describe('global toast feedback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(() => callback(0), 0))
    vi.stubGlobal('cancelAnimationFrame', clearTimeout)
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })))
    const portal = document.createElement('div')
    portal.id = PORTAL_ROOT_ID
    document.body.appendChild(portal)
  })

  afterEach(async () => {
    act(() => { sonnerToast.dismiss() })
    await advanceTime(1000)
    cleanup()
    document.getElementById(PORTAL_ROOT_ID)?.remove()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each(['success', 'info', 'warning', 'error'] as const)('renders %s in the shared top-center portal with a localized close button', async (type) => {
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()
    try {
      render(<Toaster />)
      toast[type]('操作结果', '可读的说明')
      await advanceTime(10)

      const message = screen.getByText('操作结果')
      const item = message.closest('[data-sonner-toast]')!
      const host = item.closest('[data-sonner-toaster]')!
      expect(document.getElementById(PORTAL_ROOT_ID)?.contains(item)).toBe(true)
      expect(host.getAttribute('data-x-position')).toBe('center')
      expect(host.getAttribute('data-y-position')).toBe('top')
      expect(item.getAttribute('data-rich-colors')).toBe('true')
      expect(item.getAttribute('data-type')).toBe(type)
      expect(screen.getByText('可读的说明')).toBeDefined()
      expect(document.activeElement).toBe(trigger)

      fireEvent.click(screen.getByRole('button', { name: '关闭' }))
      await advanceTime(250)
      expect(screen.queryByText('操作结果')).toBeNull()
    } finally {
      trigger.remove()
    }
  })

  it('automatically dismisses feedback after five seconds', async () => {
    render(<Toaster />)
    toast.success('保存完成')
    await advanceTime(10)
    await advanceTime(4900)
    expect(screen.getByText('保存完成')).toBeDefined()
    await advanceTime(400)
    expect(screen.queryByText('保存完成')).toBeNull()
  })

  it('pauses dismissal while the pointer is over the toast stack', async () => {
    render(<Toaster />)
    toast.warning('请阅读这条提示')
    await advanceTime(10)
    await advanceTime(2000)
    const host = screen.getByText('请阅读这条提示').closest('[data-sonner-toaster]')!
    fireEvent.mouseEnter(host)
    await advanceTime(6000)
    expect(screen.getByText('请阅读这条提示')).toBeDefined()
    fireEvent.mouseLeave(host)
    await advanceTime(3400)
    expect(screen.queryByText('请阅读这条提示')).toBeNull()
  })

  it('preserves caller actions and a custom persistent duration', async () => {
    const onClick = vi.fn()
    render(<Toaster />)
    toast.error('操作失败', undefined, centeredToastOptions({
      duration: Infinity,
      action: { label: '重试', onClick },
    }))
    await advanceTime(10)
    await advanceTime(6000)
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(onClick).toHaveBeenCalledOnce()
    await advanceTime(250)
    expect(screen.queryByText('操作失败')).toBeNull()
  })

  it('updates promise feedback in place from loading to success', async () => {
    let resolve!: (value: string) => void
    const pending = new Promise<string>((done) => { resolve = done })
    render(<Toaster />)
    act(() => {
      toast.promise(pending, { loading: '保存中', success: '已保存', error: '保存失败' })
    })
    await advanceTime(10)
    expect(screen.getByText('保存中')).toBeDefined()
    expect(screen.queryByRole('button', { name: '关闭' })).toBeNull()
    await act(async () => { resolve('done'); await pending })
    await advanceTime(10)
    expect(screen.queryByText('保存中')).toBeNull()
    expect(screen.getByText('已保存')).toBeDefined()
    expect(document.querySelectorAll('[data-sonner-toast]')).toHaveLength(1)
    expect(screen.getByRole('button', { name: '关闭' })).toBeDefined()
    expect(sonnerToast.getToasts().at(-1)).toMatchObject({ toasterId: CENTER_TOASTER_ID })
  })
})
