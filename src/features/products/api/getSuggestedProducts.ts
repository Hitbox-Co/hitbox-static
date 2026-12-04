import { useQuery } from '@tanstack/react-query'

import { MarketPrice } from '@/features/market/hooks/usePriceView'
import { useApi } from '@/lib/api'
import { Product } from '../types/product'
import { buildProductsPath, isUuid, productKeys } from './routes'

/** The few fields a suggestion card shows. */
export interface SuggestedProduct {
    id: string
    name: string
    imageUrl: string | null
    /** "T-Shirt", "Card"… — the drop type's display name, when it has one. */
    typeName: string | null
    price: MarketPrice | null
}

interface RawProduct {
    id: string
    name: string
    images?: ({ url?: string } | string)[]
    price?: MarketPrice | null
    dropType?: { code: string; name: string } | null
}

/** How many drops are read; the current one and anything past `SHOWN` is dropped. */
const FETCHED = 20
const SHOWN = 10

/**
 * "You may also like" on the drop detail: other drops of the same category
 * (`GET /products?category=&sort=popular`), with the ones of the same drop type
 * first. A T-shirt shows other T-shirts before the rest of APPAREL (caps,
 * hoodies…), since the list cannot filter by drop type itself.
 *
 * The plain `/products` list is not market-scoped, so a suggestion may not be
 * sold in the buyer's region; its card says so through `PriceText`, and its
 * detail page blocks buying, as for any other drop.
 */
export function useSuggestedProducts(product: Product | undefined) {
    const api = useApi()
    const category = product?.category
    const filters = { category, sort: 'popular' as const, limit: FETCHED }

    const q = useQuery({
        queryKey: productKeys.list(filters),
        queryFn: () => api.getPage<RawProduct>(buildProductsPath(filters)),
        enabled: !!category && !!product && isUuid(product.id),
        staleTime: 1000 * 60 * 2,
        retry: 1,
    })

    const typeCode = product?.dropType?.code
    const others = (q.data?.data ?? []).filter((p) => p.id !== product?.id)
    // Stable: same-type drops first, each group keeping the server's popularity order.
    const ranked = typeCode
        ? [...others.filter((p) => p.dropType?.code === typeCode), ...others.filter((p) => p.dropType?.code !== typeCode)]
        : others

    return {
        items: ranked.slice(0, SHOWN).map(toSuggestion),
        isLoading: q.isLoading,
    }
}

function toSuggestion(p: RawProduct): SuggestedProduct {
    const first = p.images?.[0]
    return {
        id: p.id,
        name: p.name,
        imageUrl: typeof first === 'string' ? first : (first?.url ?? null),
        typeName: p.dropType?.name ?? null,
        price: p.price ?? null,
    }
}
