import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cloneElement, createContext, useContext, useRef, useState, type ComponentProps, type HTMLAttributes, type ReactElement } from 'react'
import { getPortalContainer } from '@/shared/lib/portal-container'
import { cn } from '@/shared/lib/utils'

const ProviderContext = createContext(false)

export function TooltipProvider({ delayDuration = 400, children, ...props }: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <ProviderContext.Provider value={true}>
      <TooltipPrimitive.Provider delayDuration={delayDuration} {...props}>{children}</TooltipPrimitive.Provider>
    </ProviderContext.Provider>
  )
}

type TooltipProps = {
  children: ReactElement
  text?: string
  onlyWhenTruncated?: boolean
}

export function Tooltip({ children, text, onlyWhenTruncated = false }: TooltipProps) {
  const hasProvider = useContext(ProviderContext)
  if (!text?.trim()) return children

  const tooltip = <TooltipContent text={text} onlyWhenTruncated={onlyWhenTruncated}>{children}</TooltipContent>
  return hasProvider ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>
}

function TooltipContent({ children, text, onlyWhenTruncated }: TooltipProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const child = children as ReactElement<HTMLAttributes<HTMLElement> & { disabled?: boolean }>
  const disabled = child.props.disabled === true
  const staticText = typeof child.type === 'string' && !['button', 'a', 'input', 'select', 'textarea'].includes(child.type)
  const focusableText = staticText && child.props.tabIndex === undefined
  const triggerChild = disabled ? (
    <span tabIndex={0} className="inline-flex focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      onClick={event => event.stopPropagation()}>
      {child}
    </span>
  ) : focusableText ? cloneElement(child, {
    tabIndex: 0,
    className: cn(child.props.className, 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'),
  }) : child

  function handleOpenChange(nextOpen: boolean) {
    const element = trigger.current
    const truncated = element && (element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)
    setOpen(nextOpen && (!onlyWhenTruncated || Boolean(truncated)))
  }

  return (
    <TooltipPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <TooltipPrimitive.Trigger asChild ref={trigger}>{triggerChild}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={getPortalContainer()}>
        <TooltipPrimitive.Content
          sideOffset={6}
          collisionPadding={8}
          onClick={event => event.stopPropagation()}
          className="z-50 max-w-[min(15rem,var(--radix-tooltip-content-available-width))] rounded-lg bg-foreground px-2 py-1 text-xs text-background shadow-md [overflow-wrap:anywhere]"
        >
          {text}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
