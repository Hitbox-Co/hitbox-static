import { useAuth } from '@clerk/clerk-expo'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { discoverKeys } from '@/features/discover/api/routes'
import { marketplaceKeys } from '@/features/marketplace/api/routes'
import { useApi } from '@/lib/api'
import { retryAuthAware } from '@/lib/queries'
import { UpdateWishlistItemInput, WishlistItemView } from '../types/wishlist'
import { WISHLIST_ROUTES, buildWishlistPath, wishlistKeys } from './routes'

/** Everything that shows a heart or a wishlist row reads the same table, so refresh all of it. */
function useRefreshWishlistViews() {
    const queryClient = useQueryClient()
    return () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: wishlistKeys.all }),
            queryClient.invalidateQueries({ queryKey: discoverKeys.all }),
            queryClient.invalidateQueries({ queryKey: marketplaceKeys.all }),
        ])
}

/** GET /api/v1/wishlist 🔒 — my saved drops, newest first, page by page. */
export function useWishlistInfinite(limit = 20) {
    const api = useApi()
    const { isSignedIn } = useAuth()

    return useInfiniteQuery({
        queryKey: [...wishlistKeys.list(limit), 'infinite'],
        queryFn: ({ pageParam }) => api.getPage<WishlistItemView>(buildWishlistPath(pageParam, limit)),
        enabled: !!isSignedIn,
        initialPageParam: 1,
        getNextPageParam: (last) => (last.meta.page < (last.meta.totalPages ?? 1) ? last.meta.page + 1 : undefined),
        retry: retryAuthAware,
        staleTime: 1000 * 30,
    })
}

/** The list's largest page, and how many pages are read before giving up. */
const CONTAINS_PAGE_SIZE = 50
const CONTAINS_MAX_PAGES = 10

/**
 * Whether one drop is in my wishlist — for the drop detail's heart.
 * `GET /products/:id` carries no `isWishlisted` (only the Discover / Marketplace
 * cards do) and there is no per-drop lookup, so this reads `GET /wishlist` page
 * by page until the drop turns up or the list ends. Any variant counts, as on
 * the cards. `null` for a guest (drawn as an outline).
 */
export function useIsWishlisted(productId: string | undefined) {
    const api = useApi()
    const { isSignedIn } = useAuth()

    const q = useQuery({
        queryKey: wishlistKeys.contains(productId ?? ''),
        queryFn: async () => {
            for (let page = 1; page <= CONTAINS_MAX_PAGES; page++) {
                const res = await api.getPage<WishlistItemView>(buildWishlistPath(page, CONTAINS_PAGE_SIZE))
                if (res.data.some((item) => item.productId === productId)) return true
                if (page >= (res.meta.totalPages ?? 1)) break
            }
            return false
        },
        enabled: !!isSignedIn && !!productId,
        retry: retryAuthAware,
        staleTime: 1000 * 30,
    })

    return isSignedIn ? (q.data ?? false) : null
}

/** PATCH /api/v1/wishlist/:itemId 🔒 — change the alert toggle or note. 404 if the row is not yours. */
export function useUpdateWishlistItem() {
    const api = useApi()
    const refresh = useRefreshWishlistViews()
    return useMutation({
        mutationFn: ({ itemId, ...body }: UpdateWishlistItemInput & { itemId: string }) =>
            api.patch<WishlistItemView>(WISHLIST_ROUTES.item(itemId), body),
        onSuccess: refresh,
    })
}

/** DELETE /api/v1/wishlist/:itemId 🔒 — remove one row (204). */
export function useRemoveWishlistItem() {
    const api = useApi()
    const refresh = useRefreshWishlistViews()
    return useMutation({
        mutationFn: (itemId: string) => api.delete(WISHLIST_ROUTES.item(itemId)),
        onSuccess: refresh,
    })
}
