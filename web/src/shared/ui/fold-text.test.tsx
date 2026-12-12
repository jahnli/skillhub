/** @vitest-environment jsdom */
import { createRef } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { FoldText } from './fold-text'

afterEach(cleanup)

it('exposes one complete heading and folds only visible graphemes', () => {
  const text = '中 A 👩🏽‍💻 e\u0301'
  const ref = createRef<HTMLSpanElement>()
  render(<h1><FoldText ref={ref} text={text} /></h1>)

  const heading = screen.getByRole('heading', { name: text })
  const visual = heading.querySelector('[aria-hidden="true"]')!
  expect(visual.textContent).toBe(text)
  expect(Array.from(visual.querySelectorAll('[data-text]'), part => part.textContent)).toEqual([
    '中', 'A', '👩🏽‍💻', 'e\u0301',
  ])
  expect(ref.current?.style.color).toBe('')
})

it('keeps words and their punctuation together without restarting the stagger', () => {
  const { container } = render(<FoldText text={'Build,  AI\nassets'} stagger={0.02} />)
  const visual = container.querySelector('[aria-hidden="true"]')!
  expect(visual.textContent).toBe('Build,  AI\nassets')
  expect(Array.from(visual.children, group => group.textContent)).toEqual(['Build,', 'AI', 'assets'])
  expect(visual.querySelector<HTMLSpanElement>('[data-text="A"]')?.style.animationDelay).toBe('0.12s')
})

it('leaves empty content blank and accepts a color from the caller', () => {
  const ref = createRef<HTMLSpanElement>()
  const { rerender } = render(<FoldText ref={ref} text="" />)
  expect(ref.current?.textContent).toBe('')
  expect(ref.current?.style.color).toBe('')

  rerender(<FoldText ref={ref} text="A" textColor="var(--title-color)" />)
  expect(ref.current?.style.color).toBe('var(--title-color)')
  rerender(<FoldText ref={ref} text="A" />)
  expect(ref.current?.style.color).toBe('')
})

it.each([
  ['word', ['One', 'two', '三四']],
  ['line', ['One  two', '三四']],
] as const)('keeps whitespace and empty lines when folding by %s', (splitBy, expected) => {
  const text = 'One  two\n\n三四'
  const { container } = render(<FoldText text={text} splitBy={splitBy} stagger={0.1} />)
  const visual = container.querySelector('[aria-hidden="true"]')!
  expect(visual.textContent).toBe(text)
  expect(Array.from(visual.querySelectorAll('[data-text]'), part => part.textContent)).toEqual(expected)
  expect(visual.querySelectorAll<HTMLSpanElement>('[data-text]')[1].style.animationDelay).toBe('0.1s')
})

it('bounds the wait for long text and immediately replaces an unfinished title', () => {
  const { container, rerender } = render(<FoldText text={'长'.repeat(101)} duration={0.5} />)
  const pieces = container.querySelectorAll<HTMLSpanElement>('[aria-hidden="true"] [data-text]')
  expect(pieces[100].style.animationDelay).toBe('0.5s')

  rerender(<FoldText text="New" duration={0} />)
  expect(pieces[0].isConnected).toBe(false)
  const visible = container.querySelector('[aria-hidden="true"]')!
  expect(visible.textContent).toBe('New')
  expect(Array.from(visible.querySelectorAll<HTMLSpanElement>('[data-text]'), part => part.style.animationDelay)).toEqual(['0s', '0s', '0s'])
})
