import { useAuth } from '@clerk/clerk-expo'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi } from '@/lib/api'
import { retryAuthAware } from '@/lib/queries'
import { AvailableCoupon, CartCoupon, CheckoutQuoteInput, CouponValidation, MarketCoupon } from '../types/payments'
import { couponKeys, PAYMENT_ROUTES } from './routes'

/**
 * Coupons (backend `payments-api.md`, "Coupons and discounts").
 *
 * The app never computes a discount and never sends an amount: it sends a
 * `couponCode` and shows what the server answers. The code stored on the cart
 * is only what to show; it is sent explicitly with every quote and checkout,
 * and the server decides again each time.
 */

/** A coupon call is a user action: retrying it would burn the 10-a-minute limit. */
const noRetryOn429 = (count: number, err: unknown) =>
    (err as { status?: number })?.status === 429 ? false : retryAuthAware(count, err)

/** GET /api/v1/cart/coupon 🔒 — `{ code, valid, reason }`, re-checked on every read; null when none. */
export function useCartCoupon() {
    const api = useApi()
    const { isSignedIn } = useAuth()
    return useQuery({
        queryKey: couponKeys.cart,
        queryFn: async () => (await api.get<CartCoupon | null>(PAYMENT_ROUTES.cartCoupon)) ?? null,
        enabled: !!isSignedIn,
        retry: noRetryOn429,
    })
}

/** GET /api/v1/coupons/available 🔒 — codes assigned to this buyer that are still usable. */
export function useAvailableCoupons() {
    const api = useApi()
    const { isSignedIn } = useAuth()
    return useQuery({
        queryKey: couponKeys.available,
        queryFn: async () => (await api.get<AvailableCoupon[]>(PAYMENT_ROUTES.availableCoupons)) ?? [],
        enabled: !!isSignedIn,
        retry: noRetryOn429,
        staleTime: 1000 * 60,
    })
}

/**
 * GET /api/v1/coupons?marketId= 🔒 — the codes a buyer can pick from in their
 * region: public ones plus their own, live and valid in that market, with their
 * rules. Re-asked when the market changes (it is in the key).
 */
export function useMarketCoupons(marketId: string | undefined) {
    const api = useApi()
    const { isSignedIn } = useAuth()
    return useQuery({
        queryKey: couponKeys.market(marketId),
        queryFn: async () => (await api.get<MarketCoupon[]>(PAYMENT_ROUTES.marketCoupons(marketId!))) ?? [],
        enabled: !!isSignedIn && !!marketId,
        retry: noRetryOn429,
        staleTime: 1000 * 60,
    })
}

/**
 * POST /api/v1/coupons/validate 🔒 — the quote for a basket with the code.
 * 200 `{ valid, discount, totals, lines }`, or 400 with the coupon error code.
 * Nothing is reserved.
 */
export function useValidateCoupon() {
    const api = useApi()
    return useMutation({
        mutationFn: (input: CheckoutQuoteInput & { couponCode: string }) =>
            api.post<CouponValidation>(PAYMENT_ROUTES.validateCoupon, input),
    })
}

/** PUT /api/v1/cart/coupon 🔒 `{ code }` — remember the code on the cart (replaces any other). */
export function useApplyCartCoupon() {
    const api = useApi()
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (code: string) => api.put<CartCoupon>(PAYMENT_ROUTES.cartCoupon, { code }),
        onSuccess: (stored) => {
            queryClient.setQueryData(couponKeys.cart, stored)
            queryClient.invalidateQueries({ queryKey: ['checkout', 'quote'] })
        },
    })
}

/** DELETE /api/v1/cart/coupon 🔒 — forget the code; every quote is asked again without it. */
export function useRemoveCartCoupon() {
    const api = useApi()
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: () => api.delete(PAYMENT_ROUTES.cartCoupon),
        onSuccess: () => {
            queryClient.setQueryData(couponKeys.cart, null)
            queryClient.invalidateQueries({ queryKey: ['checkout', 'quote'] })
        },
    })
}
