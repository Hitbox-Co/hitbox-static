import { MyCollectionFilters, UserCollectionFilters } from '../types/collection'

/** Collections module endpoints. `me` routes require auth (🔒); `user/:userId` is public. */
export const COLLECTION_ROUTES = {
    /** GET — the authenticated user's own shelf (private items included). */
    me: '/api/v1/collections/me',
    /** GET — aggregated stats (item count, collections, progress) for the shelf. */
    meStats: '/api/v1/collections/me/stats',
    /**
     * PATCH — change one owned item's visibility. `:skuId` is `item.sku.id`,
     * NOT the shelf-row id (`item.id`) and not the product id.
     */
    meItem: (skuId: string) => `/api/v1/collections/me/${encodeURIComponent(skuId)}`,
    /**
     * GET — another collector's showcase: their PUBLIC items, only while their
     * profile is PUBLIC (else 403). Token optional: the owner's own token gets the whole shelf.
     */
    user: (userId: string) => `/api/v1/collections/user/${encodeURIComponent(userId)}`,
    /**
     * GET — one collection's whole set: every released drop flagged owned or missing,
     * plus my progress. Public; a token fills in `owned` and `progress` (guests get null).
     */
    progress: (collectionId: string) => `/api/v1/collections/${encodeURIComponent(collectionId)}/progress`,
    /**
     * GET — an artist's public collections, each with MY progress (owned of total).
     * Public; a token fills in `progress` (guests get null). `?page=&limit=` (≤ 50).
     */
    artist: (artistId: string) => `/api/v1/collections/artist/${encodeURIComponent(artistId)}`,
} as const

/** TanStack Query keys for the collections feature. */
export const collectionKeys = {
    all: ['collections'] as const,
    me: (filters: MyCollectionFilters = {}) => ['collections', 'me', filters] as const,
    stats: ['collections', 'me', 'stats'] as const,
    user: (userId: string, filters: UserCollectionFilters = {}) => ['collections', 'user', userId, filters] as const,
    progress: (collectionId: string) => ['collections', 'progress', collectionId] as const,
    artist: (artistId: string) => ['collections', 'artist', artistId] as const,
}

function withQuery(path: string, params: URLSearchParams) {
    const qs = params.toString()
    return qs ? `${path}?${qs}` : path
}

export function buildMyCollectionPath(filters: MyCollectionFilters) {
    const params = new URLSearchParams()
    if (filters.visibility) params.append('visibility', filters.visibility)
    if (filters.page) params.append('page', String(filters.page))
    if (filters.limit) params.append('limit', String(filters.limit))
    return withQuery(COLLECTION_ROUTES.me, params)
}

export function buildUserCollectionPath(userId: string, filters: UserCollectionFilters) {
    const params = new URLSearchParams()
    if (filters.page) params.append('page', String(filters.page))
    if (filters.limit) params.append('limit', String(filters.limit))
    return withQuery(COLLECTION_ROUTES.user(userId), params)
}
