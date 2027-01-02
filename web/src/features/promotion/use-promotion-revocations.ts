import { useQuery } from '@tanstack/react-query'
import { promotionRevocationApi } from '@/api/client'

export function useAdminPromotionRevocationHistory(page: number, size: number) {
  return useQuery({
    queryKey: ['promotion-revocations', 'history', page, size],
    queryFn: () => promotionRevocationApi.adminHistory(page, size),
  })
}
