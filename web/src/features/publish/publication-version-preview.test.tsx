/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PublicationVersionPreview } from './publication-version-preview'

vi.mock('react-i18next', () => ({ useTranslation: () => ({
  t: (key: string, options?: { version: string }) => options?.version ? `${key}: ${options.version}` : key,
}) }))
afterEach(cleanup)

it('shows selection, loading, failure and estimated version without stale values', () => {
  const onRetry = vi.fn()
  const props = { ready: false, loading: false, failed: false, version: '1.0.1+20261209', onRetry }
  const { rerender } = render(<PublicationVersionPreview {...props} />)
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewSelectPackage')
  expect(screen.queryByText(/1\.0\.1/)).toBeNull()
  rerender(<PublicationVersionPreview {...props} ready loading />)
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewLoading')
  expect(screen.queryByText(/1\.0\.1/)).toBeNull()
  rerender(<PublicationVersionPreview {...props} ready failed />)
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewFailed')
  fireEvent.click(screen.getByRole('button', { name: 'versionBump.previewRetry' }))
  expect(onRetry).toHaveBeenCalledOnce()
  rerender(<PublicationVersionPreview {...props} ready />)
  expect(screen.getByRole('status').textContent).toContain('1.0.1+20261209')
  expect(screen.getByRole('status').textContent).toContain('versionBump.previewNotice')
})
