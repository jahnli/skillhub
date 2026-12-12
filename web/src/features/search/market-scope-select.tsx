import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { namespaceApi } from '@/api/client'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

export interface MarketScopeProps {
  viewer: string | null
  namespace: string
  publicOnly?: true
  onScopeChange: (namespace: string, publicOnly?: true) => void
}

export function MarketScopeSelect({ viewer, namespace, publicOnly, onScopeChange }: MarketScopeProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const namespaces = useQuery({
    queryKey: ['namespaces', 'market', viewer],
    queryFn: ({ signal }) => namespaceApi.listVisible(signal),
    enabled: !!viewer && (open || !!namespace),
  })
  const value = namespace ? `@${namespace}` : publicOnly ? 'public' : 'all'
  const selected = namespaces.data?.find(item => item.slug === namespace)
  return (
    <Select value={value} open={open} onOpenChange={setOpen} onValueChange={next => {
      if (next === 'retry') { void namespaces.refetch(); return }
      onScopeChange(next.startsWith('@') ? next.slice(1) : '', next === 'public' ? true : undefined)
    }}>
      <SelectTrigger aria-label={t('search.market.scope')} className="h-[var(--control-sm-height)] w-auto min-w-24 max-w-48 px-2.5 py-0 font-medium sm:min-w-32">
        <SelectValue>{namespace ? selected?.displayName || `@${namespace}` : t(publicOnly ? 'search.market.public' : 'search.market.all')}</SelectValue>
      </SelectTrigger>
      <SelectContent
        density="compact"
        align="start"
        className="max-h-[min(24rem,var(--radix-select-content-available-height))] w-max max-w-[min(22rem,var(--radix-select-content-available-width))] sm:min-w-80"
      >
        <SelectItem value="all" data-analytics-id={namespace ? 'search.namespace.clear' : undefined}>
          {t('search.market.all')}
        </SelectItem>
        <SelectItem value="public">{t('search.market.public')}</SelectItem>
        {namespaces.data?.map(item => (
          <SelectItem key={item.slug} value={`@${item.slug}`}>{item.displayName} (@{item.slug})</SelectItem>
        ))}
        {namespaces.isLoading && <SelectItem disabled value="loading">{t('common.loading')}</SelectItem>}
        {namespaces.isError && <SelectItem value="retry">{t('search.market.retryNamespaces')}</SelectItem>}
      </SelectContent>
    </Select>
  )
}
