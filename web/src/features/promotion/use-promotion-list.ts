import { useQuery } from '@tanstack/react-query'
import { promotionApi } from '@/api/client'
import type { PromotionSortBy, PromotionSortDirection, PromotionStatus, PromotionTask } from '@/api/types'

export interface PromotionListParams {
  status: Exclude<PromotionStatus, 'PENDING'>
  page?: number
  size?: number
  sortBy?: PromotionSortBy
  sortDirection?: PromotionSortDirection
}

export function usePromotionList(params: PromotionListParams) {
  const normalizedParams = {
    status: params.status,
    page: params.page ?? 0,
    size: params.size ?? 20,
    sortBy: params.sortBy,
    sortDirection: params.sortDirection,
  }

  return useQuery({
    queryKey: ['promotions', normalizedParams],
    queryFn: () => promotionApi.list(normalizedParams),
    staleTime: 30_000,
  })
}

/**
 * Loads a single promotion task used by governance detail screens.
 */
export function usePromotionDetail(id: number) {
  return useQuery({
    queryKey: ['promotions', id],
    queryFn: () => promotionApi.get(id),
    enabled: !!id,
  })
}

export type { PromotionSortDirection, PromotionStatus, PromotionTask }
