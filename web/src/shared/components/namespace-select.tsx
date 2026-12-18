import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import type { Namespace } from '@/api/types'
import { NamespaceBadge } from '@/shared/components/namespace-badge'
import { isBuiltinNamespace } from '@/shared/lib/builtin-namespace'
import { formatNamespaceCoordinate } from '@/shared/lib/skill-coordinate'
import { cn } from '@/shared/lib/utils'
import { SelectItem, SelectTrigger } from '@/shared/ui/select'
import { Tooltip } from '@/shared/ui/tooltip'

export function NamespaceSelectTrigger({ className, ...props }: ComponentProps<typeof SelectTrigger>) {
  return (
    <SelectTrigger
      className={cn('[&>span]:min-w-0 [&>span]:flex-1 [&>span]:text-left [&>span]:line-clamp-none', className)}
      {...props}
    />
  )
}

type NamespaceOption = Pick<Namespace, 'slug'> & Partial<Pick<Namespace, 'displayName' | 'type'>>

export function getNamespaceDisplay(namespace: NamespaceOption, globalName: string) {
  const type = namespace.type ?? (isBuiltinNamespace(namespace.slug) ? 'GLOBAL' : 'TEAM')
  const name = type === 'GLOBAL'
    ? globalName
    : namespace.displayName?.trim() || namespace.slug
  const coordinate = formatNamespaceCoordinate(namespace.slug)
  return { name, type, coordinate, text: `${name} ${coordinate}` }
}

type NamespaceChoiceProps = {
  namespace: NamespaceOption
  nameClassName?: string
}

function ChoiceLabel({ display, nameClassName, title }: {
  display: ReturnType<typeof getNamespaceDisplay>
  nameClassName?: string
  title?: string
}) {
  return (
    <span className="flex min-w-0 w-full items-center justify-between gap-2" title={title}>
      <span className={cn('min-w-0 truncate', nameClassName)}><span>{display.name}</span></span>{' '}
      <NamespaceBadge type={display.type} name={display.coordinate} className="block max-w-[60%] shrink-0 truncate" />
    </span>
  )
}

export function NamespaceChoice({ namespace, nameClassName }: NamespaceChoiceProps) {
  const { t } = useTranslation()
  const display = getNamespaceDisplay(namespace, t('myNamespaces.globalDisplayName'))
  return <ChoiceLabel display={display} nameClassName={nameClassName} title={display.text} />
}

type NamespaceSelectItemProps = NamespaceChoiceProps & Omit<ComponentProps<typeof SelectItem>, 'value' | 'children'> & {
  value?: string
  withTooltip?: boolean
}

export function NamespaceSelectItem({ namespace, nameClassName, value, className, withTooltip, ...props }: NamespaceSelectItemProps) {
  const { t } = useTranslation()
  const display = getNamespaceDisplay(namespace, t('myNamespaces.globalDisplayName'))
  const item = (
    <SelectItem
      value={value ?? namespace.slug}
      textValue={display.text}
      className={cn('pr-3 [&>span:last-child]:min-w-0 [&>span:last-child]:w-full', className)}
      {...props}
    >
      <ChoiceLabel display={display} nameClassName={nameClassName} title={withTooltip ? undefined : display.text} />
    </SelectItem>
  )
  return withTooltip ? <Tooltip text={display.text}>{item}</Tooltip> : item
}
