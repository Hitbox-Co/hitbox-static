import { ApiRequestError } from '@/lib/api'
import { CouponOffer } from '@/features/payments/types/payments'
import { formatMoney } from './money'

/**
 * Display helpers for the buyer's offers ("Your offers" on the cart and the
 * rules popup). Nothing here decides a discount: whether a code works for the
 * cart, and what it takes off, is the server's quote (`useOfferEligibility`).
 */

/** What an offer gives, from the server's `type`, `percentBps` and (fixed) `fixedMinor`; null when the list does not say. */
export function offerValueText(offer: Pick<CouponOffer, 'type' | 'percentBps' | 'fixedMinor' | 'currency'>): string | null {
    switch (offer.type) {
        case 'PERCENTAGE':
            return offer.percentBps != null ? `${trimZeros(offer.percentBps / 100)}% off` : 'Percentage off'
        case 'FIXED_AMOUNT':
            return offer.fixedMinor != null && offer.currency
                ? `${minorToMoney(offer.fixedMinor, offer.currency)} off`
                : 'Amount off your order'
        case 'FREE_SHIPPING':
            return 'Free delivery'
        default:
            return null
    }
}

/**
 * The big line on the coupon receipt: "-10%", "-₹200", "FREE" + "DELIVERY", from
 * the server's fields (never worked out for a cart). Falls back to "OFFER".
 */
export function offerHeadline(offer: Pick<CouponOffer, 'type' | 'percentBps' | 'fixedMinor' | 'currency'>): { big: string; small: string | null } {
    if (offer.type === 'PERCENTAGE' && offer.percentBps != null) return { big: `−${trimZeros(offer.percentBps / 100)}%`, small: 'OFF YOUR ORDER' }
    if (offer.type === 'FIXED_AMOUNT' && offer.fixedMinor != null && offer.currency) {
        return { big: `−${minorToMoney(offer.fixedMinor, offer.currency).replace(/.00$/, '')}`, small: 'OFF YOUR ORDER' }
    }
    if (offer.type === 'FREE_SHIPPING') return { big: 'FREE', small: 'DELIVERY' }
    return { big: 'OFFER', small: null }
}

/** "Valid until 31 Dec 2026", or null when it has no end. */
export function offerExpiryText(expiresAt: string | null | undefined): string | null {
    if (!expiresAt) return null
    const d = new Date(expiresAt)
    if (Number.isNaN(d.getTime())) return null
    return `Valid until ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

/**
 * The minimum the server sent with `MINIMUM_ORDER_NOT_MET` (`details.minimumMinor`,
 * paise or cents), as "Minimum order ₹1,000.00". Null without it.
 */
export function minimumOrderText(err: unknown, currency: string | undefined): string | null {
    if (!(err instanceof ApiRequestError) || err.error.code !== 'MINIMUM_ORDER_NOT_MET' || !currency) return null
    const minor = (err.error.details as { minimumMinor?: unknown } | undefined)?.minimumMinor
    if (typeof minor !== 'number' || !Number.isFinite(minor)) return null
    return `Minimum order ${minorToMoney(minor, currency)}`
}

/** Minor units from the server (paise, cents) as money: 1000000 INR → "₹10,000.00". */
export function minorToMoney(minor: number, currency: string): string {
    return formatMoney(minor / 10 ** minorDigits(currency), currency)
}

/**
 * A region coupon's rules as the server listed them (`GET /coupons?marketId=`),
 * one sentence each. They are shown, not enforced here: the server's quote decides
 * whether the code works for the cart. `fallbackCurrency` (the market's) prices a
 * minimum or cap when the coupon itself has no market currency.
 */
export function offerRules(offer: CouponOffer, fallbackCurrency: string | undefined): string[] {
    const currency = offer.currency ?? fallbackCurrency
    const rules: string[] = []
    if (offer.maxDiscountMinor != null && currency) rules.push(`Takes off at most ${minorToMoney(offer.maxDiscountMinor, currency)}.`)
    if (offer.minOrderMinor != null && currency) rules.push(`Minimum order ${minorToMoney(offer.minOrderMinor, currency)}.`)
    if (offer.scope && offer.scope !== 'ORDER') rules.push('Only on some items (selected drops, artists or collections).')
    if (offer.firstOrderOnly) rules.push('Only for your first order.')
    if (offer.newUserOnly) rules.push('Only for new customers.')
    if (offer.assignedToYou) rules.push('Given to your account only.')
    return rules
}

/** Decimal places of a currency (INR/USD 2, JPY 0), for turning minor units into an amount. */
export function minorDigits(currency: string): number {
    try {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
    } catch {
        return 2
    }
}

function trimZeros(n: number): string {
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '')
}
