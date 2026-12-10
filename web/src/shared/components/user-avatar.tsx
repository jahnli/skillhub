import { useState } from 'react'
import { buildApiUrl } from '@/api/client'
import { cn } from '@/shared/lib/utils'

/** Compact, decorative avatar for an identity whose name is displayed alongside it. */
export function UserAvatar({ name, url, size = 20 }: { name: string; url?: string | null; size?: 20 | 24 | 32 }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imageUrl = url?.trim() || null
  const src = imageUrl?.startsWith('/') && !imageUrl.startsWith('//') ? buildApiUrl(imageUrl) : imageUrl

  return (
    <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground', size === 32 ? 'h-8 w-8' : size === 24 ? 'h-6 w-6' : 'h-5 w-5')}>
      {imageUrl && imageUrl !== failedUrl ? (
        <img src={src ?? undefined} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailedUrl(imageUrl)} />
      ) : (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase()}
    </span>
  )
}
