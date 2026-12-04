import { useQueries } from '@tanstack/react-query'

import { productDetailQuery } from '@/features/products/api/getProduct'
import { useApi } from '@/lib/api'
import { CartItemView } from '../types/checkout'
import { BrandGroup, groupByBrand } from '../utils/basket'

/**
 * The cart split into one group per brand (organization). One order may hold
 * one brand only (ORDERS_MIXED_ORGANIZATIONS), so each group gets its own
 * Checkout. The cart card has no organization, so it is read from each drop's
 * detail (`GET /products/:id` → `organizationId`, cached and shared with the
 * product page). A drop whose detail could not be read gets a group of its own.
 */
export function useCartBrandGroups(rows: CartItemView[]): {
    groups: BrandGroup<CartItemView>[]
    /** Still reading organizations: hold Checkout until the groups are certain. */
    loading: boolean
} {
    const api = useApi()
    const ids = [...new Set(rows.map((r) => r.productId))]
    const queries = useQueries({ queries: ids.map((id) => productDetailQuery(api, id)) })

    const orgs = new Map<string, string | null | undefined>()
    ids.forEach((id, i) => {
        const data = queries[i]?.data
        // undefined = unknown (still loading, or failed): such a row is never grouped with another.
        orgs.set(id, data ? (data.organizationId ?? null) : undefined)
    })

    return {
        groups: groupByBrand(rows, (productId) => orgs.get(productId)),
        loading: queries.some((q) => q.isLoading),
    }
}
