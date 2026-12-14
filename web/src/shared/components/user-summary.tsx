import { UserAvatar, UserAvatarInline } from '@semi-intl/avatar/avatar'
import '@semi-intl/avatar/styles.css'
import { useTranslation } from 'react-i18next'
import { buildApiUrl } from '@/api/client'

/** Data-only adapter for identities that do not include a directory profile. */
export function UserSummary({ name, account, avatarUrl, inline = false }: {
  name?: string | null
  account?: string | null
  avatarUrl?: string | null
  inline?: boolean
}) {
  const { i18n } = useTranslation()
  const url = avatarUrl?.trim()
  const user = {
    name: name?.trim() || account?.trim() || '—',
    userId: account ?? '',
    avatarUrl: url?.startsWith('/') && !url.startsWith('//') ? buildApiUrl(url) : url,
  }
  const locale = i18n.resolvedLanguage || i18n.language
  return inline ? <UserAvatarInline user={user} locale={locale} /> : <UserAvatar user={user} locale={locale} />
}
