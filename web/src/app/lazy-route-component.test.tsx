// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, Link, Outlet, RouterProvider } from '@tanstack/react-router'
import { createLazyRouteComponent, createRoleProtectedRouteComponent } from './lazy-route-component'

vi.mock('@/features/auth/use-auth', () => ({ useAuth: () => ({ user: { platformRoles: ['SUPER_ADMIN'] }, isLoading: false }) }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

async function mountRouter(component: ReturnType<typeof createLazyRouteComponent>) {
  const root = createRootRoute({ component: () => <><header>Application navigation</header><Outlet /></> })
  const initial = createRoute({ getParentRoute: () => root, path: '/', component: () => <><h1>Current page</h1><Link to="/privacy">Next page</Link></> })
  const next = createRoute({ getParentRoute: () => root, path: '/privacy', component, errorComponent: () => <div role="alert">Page failed</div> })
  const router = createRouter({ routeTree: root.addChildren([initial, next]), history: createMemoryHistory({ initialEntries: ['/'] }), defaultPendingMs: 1 })
  await router.load()
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { name: 'Current page' })
  return router
}

describe('route module loading', () => {
  it.each([false, true])('keeps the current page visible until the next module is ready (role protected: %s)', async protectedRoute => {
    const module = deferred<{ Page: () => React.JSX.Element }>()
    const importer = vi.fn(() => module.promise)
    const component = protectedRoute
      ? createRoleProtectedRouteComponent(importer, 'Page', ['SUPER_ADMIN'])
      : createLazyRouteComponent(importer, 'Page')
    const router = await mountRouter(component)

    fireEvent.click(screen.getByRole('link', { name: 'Next page' }))
    await waitFor(() => expect(importer).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('heading', { name: 'Current page' })).toBeTruthy()
    expect(screen.getByText('Application navigation')).toBeTruthy()
    expect(screen.queryByText(/loading|加载中|common.loading/i)).toBeNull()

    await act(async () => { module.resolve({ Page: () => <h1>Destination page</h1> }) })
    expect(await screen.findByRole('heading', { name: 'Destination page' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Current page' })).toBeNull()

    await act(async () => { await router.navigate({ to: '/' }) })
    await act(async () => { await router.navigate({ to: '/privacy' }) })
    expect(screen.getByRole('heading', { name: 'Destination page' })).toBeTruthy()
    expect(importer).toHaveBeenCalledTimes(1)
  })

  it('still renders the route error when its module fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const module = deferred<{ Page: () => React.JSX.Element }>()
    await mountRouter(createLazyRouteComponent(() => module.promise, 'Page'))
    fireEvent.click(screen.getByRole('link', { name: 'Next page' }))
    await act(async () => { module.reject(new Error('Page module unavailable')) })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('Application navigation')).toBeTruthy()
  })
})
