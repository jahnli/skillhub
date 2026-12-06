import { Tooltip } from '@/shared/ui/tooltip'
import { cn } from '@/shared/lib/utils'

interface NamespaceBadgeProps {
  type: 'GLOBAL' | 'TEAM'
  name: string
  className?: string
  tooltip?: string
}

export function NamespaceBadge({ type, name, className, tooltip }: NamespaceBadgeProps) {
  return (
    <Tooltip text={tooltip}>
      <span
        className={cn(
          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border transition-colors',
          type === 'GLOBAL'
            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
            : 'bg-primary/10 text-primary border-primary/20',
          className
        )}
      >
        {name}
      </span>
    </Tooltip>
  )
}
