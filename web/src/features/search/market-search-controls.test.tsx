// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { namespaceApi } from '@/api/client'
import { MarketSearchControls } from './market-search-controls'

vi.mock('@/api/client', () => ({ namespaceApi: { listVisible: vi.fn() } }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function setup(labelCount = 8) {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  const props = {
    viewer: 'viewer', onScopeChange: vi.fn(), query: '', onQueryChange: vi.fn(), onSearch: vi.fn(), source: 'platform' as const, onSourceChange: vi.fn(),
    labels: ['Office', 'Development', 'Learning', 'Writing', 'Research', 'Security', 'Design', 'Archive'].slice(0, labelCount).map(displayName => ({ slug: displayName.toLowerCase(), displayName, type: 'RECOMMENDED' })),
    selectedLabel: 'office', onLabelChange: vi.fn(), starredOnly: false, onStarredToggle: vi.fn(),
    sort: 'newest', onSortChange: vi.fn(), namespace: '', resultCount: 26, isUpdating: false,
  }
  const client = new QueryClient()
  const view = render(<MarketSearchControls {...props} />, {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
  return { ...props, updateFavorites: (starredOnly: boolean) => view.rerender(<MarketSearchControls {...props} starredOnly={starredOnly} />), updateQuery: (query: string) => view.rerender(<MarketSearchControls {...props} query={query} />), rerender: view.rerender }
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('market search controls', () => {
  it('places all sources first while keeping platform skills selected by default', () => {
    setup()
    const buttons = within(screen.getByRole('group', { name: 'search.source.label' })).getAllByRole('button')
    expect(buttons.map(button => button.textContent)).toEqual(['search.source.all', 'search.source.platform', 'search.source.github'])
    expect(buttons.map(button => button.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
  })

  it('shows each source total including zero and keeps the whole button interactive', () => {
    const props = setup()
    props.rerender(<MarketSearchControls {...props} sourceCounts={{ all: 101, platform: 99, github: 2 }} />)
    const buttons = within(screen.getByRole('group', { name: 'search.source.label' })).getAllByRole('button')
    const widths = ['101', '99', '2'].map((value, index) => within(buttons[index]).getByText(value).style.width)
    expect(widths[0]).toBeTruthy()
    expect(new Set(widths).size).toBe(1)
    props.rerender(<MarketSearchControls {...props} sourceCounts={{ all: 26, platform: 26, github: 0 }} />)
    expect(within(buttons[2]).getByText('0').style.width).not.toBe(widths[0])
    expect(buttons.map(button => button.textContent)).toEqual(['search.source.all26', 'search.source.platform26', 'search.source.github0'])
    fireEvent.click(within(buttons[2]).getByText('0'))
    expect(props.onSourceChange).toHaveBeenCalledWith('github')
  })

  it('shows repository search and omits skill-only controls in the repository view', () => {
    const props = setup()
    cleanup()
    render(<MarketSearchControls {...props} source="github" repositoryView browseNavigation={<button>repository switch</button>} />)
    expect(screen.getByRole('textbox', { name: 'githubCatalog.searchRepositories' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'search.source.github' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'repository switch' })).toBeTruthy()
    expect(screen.getByText('githubCatalog.repositoryScopeHint')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'search.market.onlyFavorites' })).toBeNull()
    expect(screen.queryByText('search.market.labels')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByText('search.results')).toBeNull()
  })

  it('lists All and Public before individual namespaces and keeps the label selection', async () => {
    const list = vi.spyOn(namespaceApi, 'listVisible').mockResolvedValue([
      { slug: 'semi', displayName: 'Global' }, { slug: 'public', displayName: 'Shared team' }, { slug: 'design', displayName: 'Design team' },
    ])
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    try {
      const props = setup()
      const open = () => fireEvent.keyDown(screen.getByRole('combobox', { name: 'search.market.scope' }), { key: 'ArrowDown' })
      open()
      const team = await screen.findByRole('option', { name: 'Shared team @semi/public' })
      expect(screen.getAllByRole('option').map(item => item.textContent)).toEqual([
        'search.market.all', 'search.market.public', 'myNamespaces.globalDisplayName @semi', 'Shared team @semi/public', 'Design team @semi/design',
      ])
      fireEvent.click(team)
      expect(props.onScopeChange).toHaveBeenCalledWith('public', undefined)
      open()
      fireEvent.click(await screen.findByRole('option', { name: 'search.market.public' }))
      expect(props.onScopeChange).toHaveBeenCalledWith('', true)
      expect(props.onLabelChange).not.toHaveBeenCalled()
    } finally {
      list.mockRestore()
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
    }
  })

  it('keeps search explicit and routes source and favorite selection to the page', () => {
    const props = setup()
    const input = screen.getByRole('textbox', { name: 'search.market.placeholder' })
    fireEvent.change(input, { target: { value: '@semi writer' } })
    expect(props.onQueryChange).toHaveBeenCalledWith('@semi writer')
    expect(props.onSearch).not.toHaveBeenCalled()
    props.updateQuery('@semi writer')
    fireEvent.submit(input.closest('form')!)
    expect(props.onSearch).toHaveBeenCalledWith('@semi writer')
    fireEvent.click(screen.getByRole('button', { name: 'search.source.github' }))
    expect(props.onSourceChange).toHaveBeenCalledWith('github')
    fireEvent.click(screen.getByRole('button', { name: 'search.market.onlyFavorites' }))
    expect(props.onStarredToggle).toHaveBeenCalledOnce()
  })

  it('switches modes without submitting and exposes one primary action in each mode', () => {
    const { rerender, ...props } = setup()
    const onModeChange = vi.fn()
    const onSignIn = vi.fn()
    const discovery = { active: false, signedIn: true, authLoading: false, disabled: false, submitRef: null, onModeChange, onSignIn }
    const query = 'Turn the meeting transcript into a list of assigned action items'
    rerender(<MarketSearchControls {...props} query={query} discovery={discovery} />)
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'search.discovery.keyword' }).checked).toBe(true)
    expect(screen.getByRole('button', { name: 'searchBar.button' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'search.discovery.task' }))
    expect(onModeChange).toHaveBeenCalledWith(true)
    expect(props.onSearch).not.toHaveBeenCalled()

    const run = vi.fn()
    rerender(<MarketSearchControls {...props} query={query} onSearch={run} discovery={{ ...discovery, active: true }} />)
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'search.discovery.placeholder' })
    expect(input.value).toBe(query)
    expect(screen.queryByRole('button', { name: 'searchBar.button' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'search.discovery.submit' }))
    expect(run).toHaveBeenCalledWith(query)
    expect(props.onSearch).not.toHaveBeenCalled()

    rerender(<MarketSearchControls {...props} onSearch={run} discovery={{ ...discovery, active: true, signedIn: false, authLoading: true }} />)
    expect(screen.queryByRole('button', { name: 'search.discovery.signInAction' })).toBeNull()

    rerender(<MarketSearchControls {...props} onSearch={run} discovery={{ ...discovery, active: true, signedIn: false }} />)
    expect(screen.queryByRole('textbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'search.discovery.signInAction' }))
    expect(onSignIn).toHaveBeenCalledOnce()
    expect(run).toHaveBeenCalledOnce()
  })

  it('reflects favorite mode in both toggle buttons and restores source controls', () => {
    const props = setup()
    const toggle = screen.getByRole('button', { name: 'search.market.onlyFavorites' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    props.updateFavorites(true)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'search.market.favorites' }).getAttribute('aria-pressed')).toBe('true')
    expect(toggle.querySelector('svg')?.getAttribute('fill')).toBe('currentColor')
    expect(screen.queryByRole('button', { name: 'search.source.github' })).toBeNull()
    fireEvent.click(toggle)
    expect(props.onStarredToggle).toHaveBeenCalledOnce()
    props.updateFavorites(false)
    expect(screen.getByRole('button', { name: 'search.source.github' })).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('searches all desktop labels, selects immediately and returns focus', async () => {
    const props = setup()
    const trigger = screen.getByRole('button', { name: 'search.market.moreLabels' })
    fireEvent.click(trigger)
    fireEvent.change(screen.getByRole('textbox', { name: 'search.market.findLabel' }), { target: { value: 'archive' } })
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(props.onLabelChange).toHaveBeenCalledWith('archive')
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'search.market.findLabel' })).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('shows only additional desktop labels by default but searches the full catalog', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'search.market.moreLabels' }))
    const list = screen.getByRole('group', { name: 'search.market.allLabels' })
    expect(list.textContent).toBe('DesignArchive')
    expect(list.querySelectorAll('button')).toHaveLength(2)
    fireEvent.change(screen.getByRole('textbox', { name: 'search.market.findLabel' }), { target: { value: 'office' } })
    expect(list.textContent).toBe('Office')
    fireEvent.change(screen.getByRole('textbox', { name: 'search.market.findLabel' }), { target: { value: 'not-found' } })
    expect(list.textContent).toBe('search.market.noLabels')
  })

  it('hides More labels when every label is already visible and keeps the mobile full list', () => {
    setup(6)
    expect(screen.queryByRole('button', { name: 'search.market.moreLabels' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'search.market.allLabels' }))
    const list = screen.getByRole('group', { name: 'search.market.allLabels' })
    expect(list.querySelectorAll('button')).toHaveLength(7)
  })

  it('keeps mobile label changes in a draft until Apply and discards Cancel', () => {
    const props = setup()
    const trigger = screen.getByRole('button', { name: 'search.market.allLabels' })
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    fireEvent.click(screen.getByRole('button', { name: 'search.market.cancel' }))
    expect(props.onLabelChange).not.toHaveBeenCalled()
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    fireEvent.click(screen.getByRole('button', { name: 'search.market.apply' }))
    expect(props.onLabelChange).toHaveBeenCalledWith('archive')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('retains a label when the mobile selection has not changed', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: 'search.market.allLabels' }))
    fireEvent.click(screen.getByRole('button', { name: 'search.market.apply' }))
    expect(props.onLabelChange).not.toHaveBeenCalled()
  })
})
