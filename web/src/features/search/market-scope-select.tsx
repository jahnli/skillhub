import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { namespaceApi } from '@/api/client'
import { NamespaceChoice, NamespaceSelectItem, NamespaceSelectTrigger } from '@/shared/components/namespace-select'
import { Select, SelectContent, SelectItem, SelectValue } from '@/shared/ui/select'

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
      <NamespaceSelectTrigger aria-label={t('search.market.scope')} className="h-[var(--control-sm-height)] w-auto min-w-24 max-w-full px-2.5 py-0 font-medium sm:min-w-32 sm:max-w-72">
        <SelectValue>
          {namespace ? <NamespaceChoice namespace={selected ?? { slug: namespace }} /> : t(publicOnly ? 'search.market.public' : 'search.market.all')}
        </SelectValue>
      </NamespaceSelectTrigger>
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
          <NamespaceSelectItem key={item.slug} namespace={item} value={`@${item.slug}`} />
        ))}
        {namespaces.isLoading && <SelectItem disabled value="loading">{t('common.loading')}</SelectItem>}
        {namespaces.isError && <SelectItem value="retry">{t('search.market.retryNamespaces')}</SelectItem>}
      </SelectContent>
    </Select>
  )
}
