import {
    CheckoutQuote,
    CheckoutQuoteLine,
    CheckoutQuoteTotals,
    QuoteAvailability,
    QuoteDiscount,
} from '@/features/payments/types/payments'

/** A quote read the same way whichever server answered. Money stays a decimal string. */
export interface BasketQuote {
    marketId: string
    currency: string
    /** One per basket line, in the order sent. */
    lines: CheckoutQuoteLine[]
    totals: CheckoutQuoteTotals
    /** The worst line's: IN_STOCK only when every line is. */
    availability: QuoteAvailability
    billingAddressRequired: boolean
    /** True when the server sent `lines` / `totals` (a multi-item server). */
    perLine: boolean
    /** What a coupon and/or automatic offers took off; null when nothing was. */
    discount: QuoteDiscount | null
}

const money = (n: number) => n.toFixed(2)

/**
 * `POST /checkout/quote` → one shape. A multi-item server sends `lines[]` and
 * `totals`; an older one only the top-level fields, which describe one unit of
 * one line — turned here into a single line, so the screens need no second path.
 *
 * Note the two meanings of "subtotal": the top-level `subtotal` is the price
 * WITHOUT tax (old field), `lines[].lineSubtotal` and `totals.subtotal` are
 * tax-inclusive. Prices include tax; shipping is added on top and is untaxed.
 */
export function normalizeQuote(quote: CheckoutQuote): BasketQuote {
    if (quote.lines?.length && quote.totals) {
        const worst: QuoteAvailability = quote.lines.every((l) => l.availability === 'IN_STOCK')
            ? 'IN_STOCK'
            : quote.lines.some((l) => l.availability === 'NOT_ON_SALE')
                ? 'NOT_ON_SALE'
                : 'SOLD_OUT'
        return {
            marketId: quote.marketId,
            currency: quote.currency,
            lines: quote.lines,
            totals: quote.totals,
            availability: worst,
            billingAddressRequired: quote.billingAddressRequired,
            perLine: true,
            discount: quote.discount ?? null,
        }
    }

    const shipping = Number(quote.shippingAmount) || 0
    const line: CheckoutQuoteLine = {
        productId: quote.productId,
        variantId: quote.variantId,
        quantity: 1,
        unitPrice: quote.unitPrice,
        lineSubtotal: quote.unitPrice,
        taxType: quote.taxType,
        taxRate: quote.taxRate,
        taxAmount: quote.taxAmount,
        shippingAmount: quote.shippingAmount,
        discountAmount: '0.00',
        lineTotal: quote.totalAmount,
        availability: quote.availability,
        unavailableReason: quote.unavailableReason,
    }
    return {
        marketId: quote.marketId,
        currency: quote.currency,
        lines: [line],
        totals: {
            subtotal: money((Number(quote.totalAmount) || 0) - shipping),
            taxAmount: quote.taxAmount,
            shippingAmount: quote.shippingAmount,
            discountAmount: '0.00',
            totalAmount: quote.totalAmount,
        },
        availability: quote.availability,
        billingAddressRequired: quote.billingAddressRequired,
        perLine: false,
        discount: null,
    }
}

/** True when the server took something off (a money string that is not "0.00"). */
export const hasAmount = (amount: string | null | undefined) => !!amount && Number(amount) !== 0

/**
 * How the discount row reads. Only a code the buyer typed is named ("Discount ·
 * SPRING10"). An automatic offer reads "Offer applied": its `campaignKey` is an
 * internal campaign name (backend: "not the buyer-facing code"), and showing it
 * made buyers type it into the code box, where it is always "not valid".
 * Never computed: the amount next to it is the quote's `totals.discountAmount`.
 */
export function discountLabel(discount: QuoteDiscount | null | undefined): string {
    if (!discount) return 'Discount'
    const codes = [
        ...new Set([discount.couponCode, ...discount.applied.map((a) => a.couponCode)].filter((c): c is string => !!c)),
    ]
    const automatic = discount.applied.some((a) => !a.couponCode)
    if (codes.length === 0) return 'Offer applied'
    return `Discount · ${codes.join(' + ')}${automatic ? ' + offer' : ''}`
}

/**
 * Which automatic offer(s) are in the discount, as a read-only note under the row
 * ("NEWYEAR2027"), shown as plain text under "Offer applied" so it reads as the
 * offer's name, not a code to type (the reason `discountLabel` itself never names it). Coupon
 * codes the buyer typed are already in the label, so only automatic offers appear.
 */
export function offerNote(discount: QuoteDiscount | null | undefined): string | undefined {
    if (!discount) return undefined
    const keys = [...new Set(discount.applied.filter((a) => !a.couponCode && a.campaignKey).map((a) => a.campaignKey))]
    return keys.length > 0 ? keys.join(' + ') : undefined
}

/** The quote line for a basket line (same drop and variant), if the server priced it. */
export function quoteLineFor(
    quote: BasketQuote | undefined,
    productId: string,
    variantId: string | null,
): CheckoutQuoteLine | undefined {
    return quote?.lines.find((l) => l.productId === productId && (l.variantId ?? null) === (variantId ?? null))
}
