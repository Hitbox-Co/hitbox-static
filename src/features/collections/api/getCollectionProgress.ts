import { useAuth } from '@clerk/clerk-expo'
import { useQuery } from '@tanstack/react-query'

import { isUuid } from '@/features/products/api/routes'
import { ApiRequestError, useApi } from '@/lib/api'
import { CollectionSet } from '../types/collection'
import { COLLECTION_ROUTES, collectionKeys } from './routes'

/**
 * GET /api/v1/collections/:collectionId/progress — one artist collection's whole
 * set: its name, blurb and cover, my owned / missing counts, and every released
 * drop flagged `owned`. Public; with a session `owned` and `progress` are filled
 * in, without one they are null. A claim invalidates `collectionKeys.all`, so the
 * set refreshes after you claim a missing drop.
 *
 * 404 COLLECTIONS_COLLECTION_NOT_FOUND (also a malformed id) will not change on retry.
 */
export function useCollectionProgress(collectionId: string | undefined) {
    const api = useApi()
    const { isSignedIn } = useAuth()

    return useQuery({
        // Signed in vs guest changes `owned` and `progress`, so it is part of the key.
        queryKey: [...collectionKeys.progress(collectionId ?? ''), isSignedIn ? 'viewer' : 'guest'],
        queryFn: () => api.get<CollectionSet>(COLLECTION_ROUTES.progress(collectionId!)),
        enabled: !!collectionId && isUuid(collectionId),
        staleTime: 1000 * 30,
        retry: (count, err) => !(err instanceof ApiRequestError && err.status >= 400 && err.status < 500) && count < 2,
    })
}
