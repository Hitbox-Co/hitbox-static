import { BasketFields, BasketLine } from '@/features/payments/types/payments'

/**
 * Basket rules mirrored from the backend (`multi-item-orders.md`): an order has
 * 1 to 10 lines and a line 1 to 5 units. The server is the authority; these only
 * keep the app from building a basket it knows will be refused.
 */
export const MAX_ORDER_LINES = 10
export const MAX_LINE_QUANTITY = 5

const clampQuantity = (q: number) => Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.round(q) || 1))

/**
 * Lines that name the same drop and variant become one (the server merges them
 * too). Order is kept: the first occurrence decides the position.
 */
export function mergeLines(lines: BasketLine[]): BasketLine[] {
    const merged = new Map<string, BasketLine>()
    for (const line of lines) {
        const key = `${line.productId}|${line.variantId ?? ''}`
        const prev = merged.get(key)
        merged.set(key, {
            productId: line.productId,
            variantId: line.variantId ?? null,
            quantity: clampQuantity((prev?.quantity ?? 0) + line.quantity),
        })
    }
    return [...merged.values()]
}

/** More than one line, or more than one unit: needs multi-item checkout on the server. */
export function isMultiItem(lines: BasketLine[]): boolean {
    return lines.length > 1 || lines.some((l) => l.quantity > 1)
}

/**
 * What to send to `POST /checkout` and `/checkout/quote` for these lines:
 * EITHER the single-product body every older build sends (one line of one unit,
 * so a single purchase is byte-for-byte what it was before multi-item orders) OR
 * `items`. Never both: the server refuses that.
 */
export function toBasketFields(lines: BasketLine[]): BasketFields {
    const basket = mergeLines(lines)
    if (basket.length === 0) throw new Error('A basket needs at least one line.')
    if (!isMultiItem(basket)) {
        const [only] = basket
        return only.variantId ? { productId: only.productId, variantId: only.variantId } : { productId: only.productId }
    }
    return {
        items: basket.map((l) => (l.variantId ? { productId: l.productId, variantId: l.variantId, quantity: l.quantity } : { productId: l.productId, quantity: l.quantity })),
    }
}

/**
 * "The same checkout": its lines (sorted, merged), market, address and coupon
 * code. The server treats the same basket with a different code (or none) as a
 * NEW order, so a different code must never reuse an Idempotency-Key. Two
 * checkouts with the same fingerprint may share an Idempotency-Key; a different
 * one must not, or the server answers ORDERS_CHECKOUT_KEY_REUSED (or, for a new
 * address under an old key, hands back the order placed with the old address).
 */
export function basketFingerprint(
    lines: BasketLine[],
    marketId: string | null | undefined,
    addressId?: string | null,
    couponCode?: string | null,
): string {
    const parts = mergeLines(lines)
        .map((l) => `${l.productId}:${l.variantId ?? '-'}:${l.quantity}`)
        .sort()
    const base = `${marketId ?? '-'}|${addressId ?? '-'}|${parts.join(',')}`
    // Without a code the fingerprint is what it always was.
    return couponCode ? `${base}|coupon:${couponCode.trim().toUpperCase()}` : base
}

export interface BrandGroup<T> {
    /** The organization id; `none` for drops with no organization; `unknown:<productId>` when it could not be read. */
    key: string
    rows: T[]
}

/**
 * Splits cart rows into one group per brand (organization), first-seen order.
 * One order may hold one brand only (ORDERS_MIXED_ORGANIZATIONS), so each group
 * is checked out on its own. `orgOf` answers a drop's organization id, `null` for
 * none, or `undefined` when it is not known — such a row gets a group of its own,
 * so a checkout can never mix it with another brand by accident.
 */
export function groupByBrand<T extends { productId: string }>(
    rows: T[],
    orgOf: (productId: string) => string | null | undefined,
): BrandGroup<T>[] {
    const groups = new Map<string, T[]>()
    for (const row of rows) {
        const org = orgOf(row.productId)
        const key = org === undefined ? `unknown:${row.productId}` : (org ?? 'none')
        const list = groups.get(key)
        if (list) list.push(row)
        else groups.set(key, [row])
    }
    return [...groups.entries()].map(([key, groupRows]) => ({ key, rows: groupRows }))
}
