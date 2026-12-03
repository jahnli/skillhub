import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { useRef, useState, type ReactElement } from 'react'
import { getPortalContainer } from '@/shared/lib/portal-container'

export const TooltipProvider = TooltipPrimitive.Provider

type TooltipProps = {
  children: ReactElement
  text: string
  onlyWhenTruncated?: boolean
}

export function Tooltip({ children, text, onlyWhenTruncated = false }: TooltipProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  function handleOpenChange(nextOpen: boolean) {
    const element = trigger.current
    const truncated = element && element.scrollWidth > element.clientWidth
    setOpen(nextOpen && (!onlyWhenTruncated || Boolean(truncated)))
  }

  return (
    <TooltipPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <TooltipPrimitive.Trigger asChild ref={trigger}>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={getPortalContainer()}>
        <TooltipPrimitive.Content
          sideOffset={6}
          collisionPadding={8}
          className="z-50 max-w-[min(15rem,var(--radix-tooltip-content-available-width))] rounded-lg bg-foreground px-2 py-1 text-xs text-background shadow-md [overflow-wrap:anywhere]"
        >
          {text}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
