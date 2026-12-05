import { useState } from 'react'
import { buildApiUrl } from '@/api/client'

/** Compact, decorative avatar for an identity whose name is displayed alongside it. */
export function UserAvatar({ name, url }: { name: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imageUrl = url?.trim() || null
  const src = imageUrl?.startsWith('/') && !imageUrl.startsWith('//') ? buildApiUrl(imageUrl) : imageUrl

  return (
    <span aria-hidden="true" className="inline-flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground">
      {imageUrl && imageUrl !== failedUrl ? (
        <img src={src ?? undefined} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailedUrl(imageUrl)} />
      ) : (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase()}
    </span>
  )
}
