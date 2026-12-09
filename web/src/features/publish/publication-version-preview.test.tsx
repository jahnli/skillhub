/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PublicationVersionPreview } from './publication-version-preview'

vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key: string, options?: { currentVersion: string, version: string }) => options?.version ? `${options.currentVersion} → ${options.version}` : key,
}) }))
afterEach(cleanup)

it('keeps loading silent and shows selection, failure and estimated version without stale values', () => {
  const onRetry = vi.fn()
  const props = { ready: false, loading: false, failed: false, currentVersion: '1.0.0+20261208', version: '1.0.1+20261209', onRetry }
  const { rerender } = render(<PublicationVersionPreview {...props} />)
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewSelectPackage')
  expect(screen.queryByText(/1\.0\.1/)).toBeNull()
  rerender(<PublicationVersionPreview {...props} ready loading />)
  expect(screen.getByRole('status').textContent).toBe('')
  expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true')
  expect(screen.queryByText(/1\.0\.1/)).toBeNull()
  rerender(<PublicationVersionPreview {...props} ready failed />)
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewFailed')
  fireEvent.click(screen.getByRole('button', { name: 'versionBump.previewRetry' }))
  expect(onRetry).toHaveBeenCalledOnce()
  rerender(<PublicationVersionPreview {...props} ready />)
  expect(screen.getByRole('status').textContent).toBe('1.0.0+20261208 → 1.0.1+20261209')
  rerender(<PublicationVersionPreview {...props} ready currentVersion={null} version="1.0.0+20261209" />)
  expect(screen.getByRole('status').textContent).toBe('versionBump.noCurrentVersion → 1.0.0+20261209')
})
