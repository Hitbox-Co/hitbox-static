import { ApiRequestError } from '@/lib/api'
import { describeApiError } from '@/lib/api-errors'

/** Looks up a drop's display name by id, so an error can say which item it is about. */
export type NameOf = (productId: string) => string | undefined

interface BasketErrorDetails {
    productId?: string
    productIds?: string[]
    requested?: number
    available?: number
}

const detailsOf = (err: ApiRequestError) => (err.error.details ?? {}) as BasketErrorDetails

/** The drop an error is about, when the server named exactly one. */
export function errorProductId(err: unknown): string | null {
    if (!(err instanceof ApiRequestError)) return null
    const d = detailsOf(err)
    if (d.productId) return d.productId
    return d.productIds?.length === 1 ? d.productIds[0] : null
}

/** "“Cobalt Mind”" for a known drop, else the fallback. */
function named(nameOf: NameOf | undefined, productId: string | null | undefined, fallback: string): string {
    const name = productId ? nameOf?.(productId) : undefined
    return name ? `“${name}”` : fallback
}

/**
 * A sentence for a failed quote / checkout / resume / refund call, keyed on the
 * error `code` (never the message). With `nameOf`, a basket error names the
 * item it is about (sold out, not sold in this region, not on sale).
 */
export function paymentErrorMessage(err: unknown, nameOf?: NameOf): string {
    if (err instanceof ApiRequestError) {
        const d = detailsOf(err)
        switch (err.error.code) {
            case 'ORDERS_NOT_FOUND':
            case 'PAYMENTS_NOT_FOUND':
                return "We couldn't find that order."
            case 'ORDERS_NOT_PURCHASABLE':
                return d.productId && nameOf?.(d.productId)
                    ? `${named(nameOf, d.productId, '')} is not on sale right now. Remove it to continue.`
                    : 'This drop is not on sale right now.'
            case 'ORDERS_OUT_OF_STOCK': {
                const item = named(nameOf, d.productId, '')
                if (item && typeof d.available === 'number' && typeof d.requested === 'number' && d.available > 0) {
                    return `Only ${d.available} of ${item} left (you asked for ${d.requested}). Lower the quantity and try again. Nothing was held.`
                }
                return item ? `${item} is sold out. Remove it to continue — nothing was held.` : 'Sold out — check back soon.'
            }
            case 'ORDERS_NO_PRICE': {
                const ids = d.productIds ?? (d.productId ? [d.productId] : [])
                const names = ids.map((id) => nameOf?.(id)).filter(Boolean) as string[]
                if (names.length) {
                    return `${names.map((n) => `“${n}”`).join(', ')} ${names.length === 1 ? 'is' : 'are'} not available in your region. Remove ${names.length === 1 ? 'it' : 'them'} or change region.`
                }
                return 'Not available in your region'
            }
            case 'ORDERS_MIXED_ORGANIZATIONS':
                return 'These items are sold by different brands, so they must be paid for in separate orders. Check out each brand on its own.'
            case 'PAYMENTS_MULTI_ITEM_DISABLED':
                return "Paying for several items in one order isn't switched on yet. Buy one item at a time for now."
            case 'ORDERS_CHECKOUT_KEY_REUSED':
                return 'Your basket changed while paying. Please tap Pay again.'
            case 'PAYMENTS_BILLING_ADDRESS_REQUIRED':
                return 'Add a billing address to continue — it decides the tax on your invoice.'
            case 'USERS_ADDRESS_ARCHIVED':
                return 'That address was deleted. Pick another one.'
            case 'USERS_ADDRESS_USAGE_MISMATCH':
                return 'That address is saved for a different use. Pick another one.'
            case 'PAYMENTS_NO_GATEWAY':
            case 'PAYMENTS_GATEWAY_UNAVAILABLE':
                return 'Payments are not available for this drop right now.'
            case 'PAYMENTS_GATEWAY_REJECTED':
                return 'The payment provider refused to start this payment. Please try again.'
            case 'PAYMENTS_GATEWAY_UNREACHABLE':
                return 'We could not reach the payment provider. Please try again.'
            case 'PAYMENTS_ORDER_NOT_PAYABLE':
                return 'This order can no longer be paid. Reload it to see its status.'
            case 'PAYMENTS_RESERVATION_EXPIRED':
                return 'Time ran out and the items were released. Start again from your cart.'
            case 'PAYMENTS_FORBIDDEN':
                return 'That order is not yours.'
            case 'PAYMENTS_NOT_REFUNDABLE':
                return "This order can't be refunded in its current state."
            case 'PAYMENTS_INVALID_TRANSITION':
                return 'A refund is already open for this item.'
            case 'PAYMENTS_ORDER_LINE_REQUIRED':
                return 'This order has several items. Choose the item you want to refund.'
            case 'PAYMENTS_RETURN_WINDOW_CLOSED':
                return 'The 10-day return window for this order has closed.'
            case 'PAYMENTS_AMOUNT_EXCEEDS_CAPTURE':
                return 'That is more than is left to refund on this item.'
            case 'PAYMENTS_RETURN_DESCRIPTION_TOO_SHORT':
                return 'Please describe the problem in at least 20 characters.'
            case 'PAYMENTS_RETURN_EVIDENCE_REQUIRED':
                return 'Add at least one photo of the item.'
            case 'PAYMENTS_RETURN_EVIDENCE_INVALID':
                return 'One of your photos could not be used. Remove it and add it again.'
            case 'PAYMENTS_EVIDENCE_STORAGE_UNAVAILABLE':
                return 'Returns are not available right now. Please contact support.'
            case 'VALIDATION_ERROR':
                return 'Something in this basket is not allowed (at most 10 items, 5 of each). Adjust it and try again.'
        }
    }
    return describeApiError(err)
}
