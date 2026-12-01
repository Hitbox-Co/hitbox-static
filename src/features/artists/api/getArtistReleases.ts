import { useQuery } from '@tanstack/react-query'

import { MarketPrice } from '@/features/market/hooks/usePriceView'
import { buildProductsPath, isUuid } from '@/features/products/api/routes'
import { useApi } from '@/lib/api'
import { artistKeys } from './routes'

/** The few fields of a drop a release card shows. */
export interface ArtistRelease {
    id: string
    name: string
    imageUrl: string | null
    category: string | null
    rarity: string | null
    price: MarketPrice | null
    publishedAt: string | null
}

interface RawProduct {
    id: string
    name: string
    category?: string | null
    rarity?: string | null
    price?: MarketPrice | null
    publishedAt?: string | null
    images?: ({ url?: string } | string)[]
}

const toRelease = (p: RawProduct): ArtistRelease => {
    const first = p.images?.[0]
    return {
        id: p.id,
        name: p.name,
        imageUrl: typeof first === 'string' ? first : (first?.url ?? null),
        category: p.category ?? null,
        rarity: p.rarity ?? null,
        price: p.price ?? null,
        publishedAt: p.publishedAt ?? null,
    }
}

/**
 * The artist's newest drops — `GET /products?artistId=&sort=newest` (public,
 * viewable drops only). `total` is the artist's whole count from `meta`.
 * Matches only drops that carry the artist themselves, not ones that get it
 * through a collection.
 */
export function useArtistReleases(artistId: string | undefined, limit = 12) {
    const api = useApi()
    const q = useQuery({
        queryKey: artistKeys.releases(artistId ?? '', limit),
        queryFn: () => api.getPage<RawProduct>(buildProductsPath({ artistId, sort: 'newest', limit })),
        enabled: !!artistId && isUuid(artistId),
        staleTime: 1000 * 60 * 2,
        retry: 1,
    })
    return {
        items: (q.data?.data ?? []).map(toRelease),
        total: q.data?.meta.total,
        isLoading: q.isLoading,
        isError: q.isError,
    }
}
