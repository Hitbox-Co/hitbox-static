import { useAuth } from '@clerk/clerk-expo'
import { useQueries } from '@tanstack/react-query'

import { isCouponError, isCouponRateLimited } from '@/features/payments/api/couponErrors'
import { PAYMENT_ROUTES } from '@/features/payments/api/routes'
import { AvailableCoupon, CheckoutQuote, CheckoutQuoteInput } from '@/features/payments/types/payments'
import { useApi } from '@/lib/api'

/** Whether one of the buyer's offers works for the cart as it is now. */
export type OfferCheck =
    | { status: 'checking' }
    /** The server quoted an order with the code: `saving` is its `totals.discountAmount`. */
    | { status: 'eligible'; saving: string; currency: string }
    /** The server refused the code for every order in the cart; `error` carries its reason. */
    | { status: 'ineligible'; error: unknown }
    /** Could not ask (network, 429, no basket): neither offered nor refused. */
    | { status: 'unknown'; error: unknown }

/** More than this many offers are listed but not checked one by one. */
const MAX_CHECKED = 10

/**
 * Asks the server, per offer, for a quote of the cart WITH that code
 * (`POST /checkout/quote` + `couponCode`, the same call the cart prices with).
 * A code that is quoted for any of the cart's orders is eligible; one refused by
 * all of them is not, with the server's reason. The app never judges a rule.
 *
 * The quote, not `POST /coupons/validate`, on purpose: validate is capped at 10
 * a minute per buyer for typed codes, and checking a list of offers on every
 * cart change would use that up and block the buyer's own Apply.
 * Re-asked when the cart, market or address changes (the baskets are the key).
 */
export function useOfferEligibility(offers: AvailableCoupon[], baskets: CheckoutQuoteInput[]): Record<string, OfferCheck> {
    const api = useApi()
    const { isSignedIn } = useAuth()
    const checked = offers.slice(0, MAX_CHECKED)

    const results = useQueries({
        queries: checked.map((offer) => ({
            queryKey: ['checkout', 'offer-check', offer.code, baskets] as const,
            enabled: !!isSignedIn && baskets.length > 0,
            retry: false,
            staleTime: 1000 * 30,
            queryFn: async (): Promise<OfferCheck> => {
                let refusal: unknown = null
                for (const basket of baskets) {
                    try {
                        const quote = await api.post<CheckoutQuote>(PAYMENT_ROUTES.quote, { ...basket, couponCode: offer.code })
                        return {
                            status: 'eligible',
                            saving: quote.totals?.discountAmount ?? quote.discount?.totalAmount ?? '0.00',
                            currency: quote.currency,
                        }
                    } catch (err) {
                        if (isCouponRateLimited(err) || !isCouponError(err)) return { status: 'unknown', error: err }
                        refusal ??= err
                    }
                }
                return { status: 'ineligible', error: refusal }
            },
        })),
    })

    const out: Record<string, OfferCheck> = {}
    checked.forEach((offer, i) => {
        const r = results[i]
        out[offer.code] = r?.data ?? (r?.isError ? { status: 'unknown', error: r.error } : baskets.length === 0 ? { status: 'unknown', error: null } : { status: 'checking' })
    })
    return out
}
