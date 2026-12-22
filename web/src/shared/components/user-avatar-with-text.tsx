import { UserAvatarLink, type UserAvatarLinkProps } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useEffect, useRef, useState } from 'react'
import { Tooltip } from '@/shared/ui/tooltip'

function IdentityText({ text, className }: { text: string; className: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setTruncated(element.scrollWidth > element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, truncated])
  return (
    <Tooltip text={truncated ? text : undefined}>
      <span ref={ref} className={className}>{text}</span>
    </Tooltip>
  )
}

/** UserAvatarLink owns the avatar and preview. Keep both text rows separately selectable. */
export function UserAvatarWithText({ user, feishuOpenId, ...props }: Omit<UserAvatarLinkProps, 'href' | 'contact'> & { feishuOpenId?: string }) {
  const account = user.userId !== user.name && user.userId
  return (
    <div className="si-identity">
      <UserAvatarLink className="shrink-0" {...props} user={user} contact={{ platform: 'feishu', openId: feishuOpenId }} />
      <div className="si-identity-text">
        <IdentityText className="si-identity-name" text={user.name} />
        {account && <IdentityText className="si-identity-secondary" text={account} />}
      </div>
    </div>
  )
}
