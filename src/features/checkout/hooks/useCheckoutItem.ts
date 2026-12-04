import { useQueries } from '@tanstack/react-query'

import { NameOf } from '@/features/payments/api/errors'
import { productDetailQuery } from '@/features/products/api/getProduct'
import { useApi } from '@/lib/api'
import { CheckoutLine, useCheckoutState } from '../store/checkoutStore'
import { CheckoutItem } from '../types/checkout'

/**
 * The drops being checked out, one `CheckoutItem` per basket line, read from the
 * real products (`GET /products/:id`) so the name, artwork and rarity are live.
 * Money is never taken from here: the quote is the price.
 */
export function useCheckoutItems() {
    const { lines } = useCheckoutState()
    const api = useApi()
    const queries = useQueries({ queries: lines.map((l) => productDetailQuery(api, l.productId)) })

    const items: CheckoutItem[] = []
    let notForSale = false
    lines.forEach((line: CheckoutLine, i) => {
        const product = queries[i]?.data
        if (!product) return
        const unitPriceUsd = product.priceInDollars != null ? Number(product.priceInDollars) : NaN
        if (!Number.isFinite(unitPriceUsd)) {
            notForSale = true
            return
        }
        items.push({
            productId: product.id,
            name: product.name,
            imageUrl: product.images[0]?.url ?? null,
            creator: product.artistName ?? product.collection?.artist.name ?? product.collection?.name ?? null,
            unitPriceUsd,
            rarity: product.rarity,
            rewardPoints: product.rewardPoints,
            quantity: line.quantity,
            variantLabel: line.variantLabel,
            variantId: line.variantId,
        })
    })

    const isLoading = queries.some((q) => q.isLoading)
    const isError = queries.some((q) => q.isError)
    const complete = lines.length > 0 && items.length === lines.length

    // For error messages that name the item ("“Cobalt Mind” is sold out").
    const names = new Map(queries.map((q) => [q.data?.id, q.data?.name]))
    const nameOf: NameOf = (productId) => names.get(productId) ?? undefined

    return {
        lines,
        /** Every line's item, in basket order — or empty until all have loaded. */
        items: complete ? items : [],
        /** The first line's item, for the single-drop parts of the screens. */
        item: complete ? items[0] : null,
        isLoading: lines.length > 0 && isLoading,
        isError: lines.length > 0 && isError,
        /** A product loaded but has no price, so it cannot be bought. */
        notForSale,
        nameOf,
        refetch: () => queries.forEach((q) => q.isError && q.refetch()),
    }
}
