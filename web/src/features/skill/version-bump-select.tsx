import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { VersionBump } from '@/api/types'
import { cn } from '@/shared/lib/utils'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

export type { VersionBump } from '@/api/types'

const choices: VersionBump[] = ['PATCH', 'MINOR', 'MAJOR']

export function VersionBumpSelect({ value, onChange, disabled, preview }: {
  value: VersionBump
  onChange: (value: VersionBump) => void
  disabled?: boolean
  preview?: ReactNode
}) {
  const { t } = useTranslation()
  const id = useId()
  const choiceLabel = (choice: VersionBump, compact = false) => (
    <span className="flex w-full min-w-0 items-center justify-between gap-3">
      <span className={compact ? 'min-w-0 truncate font-medium' : 'min-w-0 whitespace-normal font-medium'}>{t(`versionBump.${choice}.label`)}</span>
      <span className="badge-soft badge-soft-blue h-5 shrink-0 !px-1.5 !py-0 font-mono !text-[10px] leading-none">{choice}</span>
    </span>
  )
  return (
    <div className="space-y-3">
      <Label htmlFor={id}>{t('versionBump.label')}</Label>
      <Select value={value} onValueChange={next => {
        if (next === 'PATCH' || next === 'MINOR' || next === 'MAJOR') onChange(next)
      }} disabled={disabled}>
        <SelectTrigger id={id} aria-describedby={`${id}-help`} className="[&>span:first-child]:min-w-0 [&>span:first-child]:flex-1">
          <SelectValue>{choiceLabel(value, true)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {choices.map(choice => (
            <SelectItem key={choice} value={choice} textValue={`${t(`versionBump.${choice}.label`)} ${choice}`} className="pl-12 pr-3 [&>span:last-child]:w-full">
              <span className="block space-y-1 whitespace-normal">
                {choiceLabel(choice)}
                <span className="block text-xs leading-5 text-muted-foreground">{t(`versionBump.${choice}.description`)}</span>
                <span className={cn('block font-mono text-xs', choice === 'MAJOR' ? 'text-warning' : 'text-muted-foreground')}>{t(`versionBump.${choice}.example`)}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div id={`${id}-help`} className="space-y-1 px-3 text-xs leading-5 text-muted-foreground">
        <p>{t(`versionBump.${value}.description`)}</p>
        {preview ?? <p className={cn('font-mono', value === 'MAJOR' && 'text-warning')}>{t(`versionBump.${value}.example`)}</p>}
      </div>
    </div>
  )
}
