import { Tooltip } from '@/shared/ui/tooltip'
import { useId, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ReviewScope } from '@/api/types'
import type { ReviewCenterFilters } from './review-center-filters'
import { REVIEW_KINDS, REVIEW_STATUSES, SCAN_VERDICTS } from './review-center-filters'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { NamespaceSelectItem, NamespaceSelectTrigger } from '@/shared/components/namespace-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import './review-center-filter-form.css'

interface ReviewFilterOption { value: string; label: string }
interface ReviewCenterFilterFormProps {
  value: ReviewCenterFilters
  namespaces: ReviewScope[]
  namespaceLoading?: boolean
  onChange: (filters: ReviewCenterFilters) => void
  onApply: () => void
  onReset: () => void
}

export const REVIEW_FILTER_TRIGGER_CLASS_NAME = 'h-11 w-full rounded-lg bg-background px-3 text-sm md:h-8 md:w-44'
export const REVIEW_FILTER_CONTENT_CLASS_NAME = 'w-[var(--radix-select-trigger-width)] min-w-0 max-w-[var(--radix-select-trigger-width)] [&_[role=option]]:min-h-11 [&_[role=option]]:rounded-lg [&_[role=option]]:py-1.5 md:[&_[role=option]]:min-h-8 md:[&_[role=option]]:py-1 [&_[data-radix-select-viewport]]:h-auto [&_[data-radix-select-viewport]]:min-w-0 [&_[data-radix-select-viewport]]:p-1.5'

function measureScopeLabel(option: HTMLElement) {
  option.closest('.review-scope-menu')?.setAttribute('data-pointer', '')
  const label = option.querySelector<HTMLElement>('.review-scope-label')
  if (!label) return
  const distance = Math.max(0, label.scrollWidth - label.clientWidth)
  label.style.setProperty('--scope-label-offset', `${-distance}px`)
  label.style.setProperty('--scope-label-duration', `${Math.max(350, distance * 22)}ms`)
  label.toggleAttribute('data-overflow', distance > 0)
}

export function ReviewCenterFilterForm({ value, namespaces, namespaceLoading, onChange, onApply, onReset }: ReviewCenterFilterFormProps) {
  const { t } = useTranslation()
  const id = useId()
  const setValue = <K extends keyof ReviewCenterFilters>(key: K, next: ReviewCenterFilters[K]) => onChange({ ...value, [key]: next })
  const submit = (event: FormEvent) => { event.preventDefault(); onApply() }
  const field = (key: 'status' | 'reviewKind' | 'scanVerdict', options: ReviewFilterOption[]) => (
    <div className={key === 'status' ? 'col-span-2 min-w-0' : 'min-w-0'}>
      <label htmlFor={`${id}-${key}`} className="mb-2 block text-xs font-medium text-muted-foreground">{t(`reviewCenter.filters.${key}`)}</label>
      <Select value={value[key]} onValueChange={(next) => setValue(key, next as ReviewCenterFilters[typeof key])}>
        <SelectTrigger id={`${id}-${key}`} data-analytics-id={key === 'status' ? 'review.filter.status.interact' : key === 'reviewKind' ? 'review.filter.kind.interact' : 'review.filter.verdict.interact'} className={REVIEW_FILTER_TRIGGER_CLASS_NAME}><SelectValue /></SelectTrigger>
        <SelectContent sideOffset={8} align="start" className={REVIEW_FILTER_CONTENT_CLASS_NAME}>
          {options.map((option) => (
            <Tooltip key={option.value} text={option.label}>
              <SelectItem value={option.value} textValue={option.label} data-analytics-id={key === 'status' ? 'review.filter.status.select' : key === 'reviewKind' ? 'review.filter.kind.select' : 'review.filter.verdict.select'}>
                <span className="block truncate">{option.label}</span>
              </SelectItem>
            </Tooltip>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
  return (
    <form onSubmit={submit} className="rounded-lg bg-secondary p-5" aria-label={t('reviewCenter.filters.title')}>
      <h2 className="mb-5 text-[15px] font-semibold">{t('reviewCenter.filters.title')}</h2>
      <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 md:flex md:flex-wrap md:items-end">
        <div className="col-span-2 min-w-0 md:w-[408px] md:max-w-full">
          <label htmlFor={`${id}-q`} className="mb-2 block text-xs font-medium text-muted-foreground">{t('reviewCenter.filters.q')}</label>
          <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input id={`${id}-q`} value={value.q} onChange={(event) => setValue('q', event.target.value)} placeholder={t('reviewCenter.filters.searchPlaceholder')} className="h-11 bg-background pl-9 md:h-8" /></div>
        </div>
        {field('status', REVIEW_STATUSES.map((status) => ({ value: status, label: t(`reviewCenter.status.${status}`) })))}
        <div className="col-span-2 min-w-0 md:w-72">
          <label htmlFor={`${id}-namespace`} className="mb-2 block text-xs font-medium text-muted-foreground">{t('reviewCenter.filters.namespace')}</label>
          <Select value={value.namespace} onValueChange={next => setValue('namespace', next)} disabled={namespaceLoading}>
            <NamespaceSelectTrigger id={`${id}-namespace`} data-analytics-id="review.filter.namespace.interact" className={`${REVIEW_FILTER_TRIGGER_CLASS_NAME} md:w-full`}>
              <SelectValue />
            </NamespaceSelectTrigger>
            <SelectContent sideOffset={8} align="start" className={`${REVIEW_FILTER_CONTENT_CLASS_NAME} review-scope-menu`}
              onKeyDownCapture={event => event.currentTarget.removeAttribute('data-pointer')}>
              <Tooltip text={t('reviewCenter.filters.allScopes')}>
                <SelectItem value="ALL" data-analytics-id="review.filter.namespace.select">{t('reviewCenter.filters.allScopes')}</SelectItem>
              </Tooltip>
              {namespaces.map(namespace => (
                <NamespaceSelectItem
                  key={namespace.slug}
                  namespace={namespace}
                  withTooltip
                  nameClassName="review-scope-label"
                  onPointerEnter={event => measureScopeLabel(event.currentTarget)}
                  data-analytics-id="review.filter.namespace.select"
                />
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 md:flex md:flex-wrap md:items-end">
        {field('reviewKind', REVIEW_KINDS.map((kind) => ({ value: kind, label: t(`reviewCenter.kind.${kind}`) })))}
        {field('scanVerdict', SCAN_VERDICTS.map(verdict => ({ value: verdict, label: t(verdict === 'ALL' ? 'reviewCenter.filters.allVerdicts' : `securityAudit.verdict.${verdict}`) })))}
        <div className="col-span-2 mt-2 flex w-full gap-3 md:ml-auto md:mt-0 md:w-auto">
          <Button data-analytics-id="review.filter.reset" type="button" variant="outline" onClick={onReset} className="h-11 flex-1 bg-background md:h-8 md:w-20 md:flex-none">{t('reviewCenter.filters.reset')}</Button>
          <Button data-analytics-id="review.filter.apply" type="submit" className="h-11 flex-1 md:h-8 md:w-[100px] md:flex-none">{t('reviewCenter.filters.apply')}</Button>
        </div>
      </div>
      </div>
    </form>
  )
}
