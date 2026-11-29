import { useAuth } from '@clerk/clerk-expo'
import { useQuery } from '@tanstack/react-query'

import { useApi } from '@/lib/api'
import { retryAuthAware } from '@/lib/queries'
import { RecentPurchases } from '../types/order'
import { buildRecentPurchasesPath, orderKeys } from './routes'

/**
 * GET /api/v1/orders/recent-purchases 🔒 — what I bought in the last `hours`
 * (default 24): paid orders still standing, newest payment first, and the drops
 * they were for. Only the caller's own orders are ever returned, so this cannot
 * say anything about another collector. Sits under `orderKeys.all`, so checkout
 * and cancel refresh it.
 */
export function useRecentPurchases(options: { hours?: number; enabled?: boolean } = {}) {
    const api = useApi()
    const { isSignedIn } = useAuth()
    const hours = options.hours ?? 24

    return useQuery({
        queryKey: orderKeys.recent(hours),
        queryFn: () => api.get<RecentPurchases>(buildRecentPurchasesPath(hours)),
        enabled: !!isSignedIn && (options.enabled ?? true),
        retry: retryAuthAware,
        staleTime: 1000 * 30,
    })
}
