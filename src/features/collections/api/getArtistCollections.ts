import { useAuth } from '@clerk/clerk-expo'
import { useQuery } from '@tanstack/react-query'

import { isUuid } from '@/features/products/api/routes'
import { ApiRequestError, useApi } from '@/lib/api'
import { ArtistCollections } from '../types/collection'
import { COLLECTION_ROUTES, collectionKeys } from './routes'

/**
 * GET /api/v1/collections/artist/:artistId — the artist's public collections,
 * each with `totalDrops` and MY `progress` (owned of total; null without a
 * session). The first 50 are read. A claim invalidates `collectionKeys.all`, so
 * the progress refreshes after you claim.
 *
 * 404 COLLECTIONS_ARTIST_NOT_FOUND (also a malformed id, or a profile that is not
 * public) will not change on retry.
 */
export function useArtistCollections(artistId: string | undefined) {
    const api = useApi()
    const { isSignedIn } = useAuth()

    return useQuery({
        // Signed in vs guest changes `progress`, so it is part of the key.
        queryKey: [...collectionKeys.artist(artistId ?? ''), isSignedIn ? 'viewer' : 'guest'],
        queryFn: () => api.get<ArtistCollections>(`${COLLECTION_ROUTES.artist(artistId!)}?limit=50`),
        enabled: !!artistId && isUuid(artistId),
        staleTime: 1000 * 30,
        retry: (count, err) => !(err instanceof ApiRequestError && err.status >= 400 && err.status < 500) && count < 2,
    })
}
