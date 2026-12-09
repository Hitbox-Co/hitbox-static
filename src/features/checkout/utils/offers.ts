import { ApiRequestError } from '@/lib/api'
import { AvailableCoupon } from '@/features/payments/types/payments'
import { formatMoney } from './money'

/**
 * Display helpers for the buyer's offers ("Your offers" on the cart and the
 * rules popup). Nothing here decides a discount: whether a code works for the
 * cart, and what it takes off, is the server's quote (`useOfferEligibility`).
 */

/** What an offer gives, from its `type` and the server's `percentBps`; null when the list does not say. */
export function offerValueText(offer: Pick<AvailableCoupon, 'type' | 'percentBps'>): string | null {
    switch (offer.type) {
        case 'PERCENTAGE':
            return offer.percentBps != null ? `${trimZeros(offer.percentBps / 100)}% off` : 'Percentage off'
        case 'FIXED_AMOUNT':
            return 'Amount off your order'
        case 'FREE_SHIPPING':
            return 'Free delivery'
        default:
            return null
    }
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
    return `Minimum order ${formatMoney(minor / 10 ** minorDigits(currency), currency)}`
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
