import { useQuery } from '@tanstack/react-query'

import { buildDiscoverCreatorsPath } from '@/features/discover/api/routes'
import { DiscoverCreatorItem } from '@/features/discover/types/discover'
import { isUuid } from '@/features/products/api/routes'
import { useApi } from '@/lib/api'
import { artistKeys } from './routes'

/** Safety stop: 10 pages × 50 creators. */
const MAX_PAGES = 10

/**
 * The artist's name, handle, avatar, cover and drop count.
 *
 * There is no "get one artist" endpoint, so this reads Discover's creators
 * (`GET /discover/creators`, public, 50 a page) until the id turns up. Null when
 * the artist is not in that list (it only lists artists with a public drop); the
 * screen then falls back to the name on `GET /collections/artist/:id`. There is no
 * public bio, genre, social link or follower count to read.
 */
export function useArtistIdentity(artistId: string | undefined) {
    const api = useApi()

    return useQuery({
        queryKey: artistKeys.identity(artistId ?? ''),
        queryFn: async (): Promise<DiscoverCreatorItem | null> => {
            for (let page = 1; page <= MAX_PAGES; page++) {
                const res = await api.getPage<DiscoverCreatorItem>(buildDiscoverCreatorsPath({ page, limit: 50 }))
                const hit = res.data.find((c) => c.id === artistId)
                if (hit) return hit
                if (page >= (res.meta.totalPages ?? 1)) break
            }
            return null
        },
        enabled: !!artistId && isUuid(artistId),
        staleTime: 1000 * 60 * 5,
        retry: 1,
    })
}
