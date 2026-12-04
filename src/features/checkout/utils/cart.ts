import type { CheckoutLine } from '../store/checkoutStore'
import type { CartItemView } from '../types/checkout'

/** A row's quantity; older servers send none, which means one. */
export const rowQuantity = (row: CartItemView) => Math.max(1, row.quantity ?? 1)

/**
 * Can this row go into a checkout now: the drop is on sale and its price belongs
 * to the selected market (a price from another market means "not sold here").
 */
export function isCheckoutable(row: CartItemView, selectedMarketId: string | null | undefined): boolean {
    const product = row.product
    if (!product?.isPurchasable) return false
    const priceMarket = product.price?.marketId
    return !selectedMarketId || !priceMarket || priceMarket === selectedMarketId
}

/** The basket lines for the checkoutable rows of one group. */
export function checkoutLinesOf(rows: CartItemView[], selectedMarketId: string | null | undefined): CheckoutLine[] {
    return rows
        .filter((r) => isCheckoutable(r, selectedMarketId))
        .map((r) => ({
            productId: r.productId,
            variantId: r.variant?.id ?? null,
            variantLabel: r.variant?.label ?? null,
            quantity: rowQuantity(r),
        }))
}

/**
 * Indicative subtotal of rows (price × quantity), one entry per currency. Not a
 * charge: the checkout quote is the price.
 */
export function rowsSubtotals(rows: CartItemView[]): { currency: string; amount: string }[] {
    const sums = new Map<string, number>()
    for (const r of rows) {
        const price = r.product?.price
        if (!price) continue
        const amount = price.isFree ? 0 : Number(price.amount) || 0
        sums.set(price.currency, (sums.get(price.currency) ?? 0) + amount * rowQuantity(r))
    }
    return [...sums.entries()].map(([currency, amount]) => ({ currency, amount: amount.toFixed(2) }))
}

/** "Kaze" or "Kaze, Aya" — a brand group's name, from its rows' artists. */
export function groupLabel(rows: CartItemView[]): string | null {
    const names = [...new Set(rows.map((r) => r.product?.artist?.name).filter(Boolean) as string[])]
    if (names.length === 0) return null
    return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')
}
