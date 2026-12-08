import { useMutation, useQueryClient } from '@tanstack/react-query'

import { cartKeys } from '@/features/checkout/api/routes'
import { orderKeys } from '@/features/orders/api/routes'
import { useApi } from '@/lib/api'
import { CheckoutInput, CheckoutView } from '../types/payments'
import { couponKeys, PAYMENT_ROUTES } from './routes'

/** A checkout body plus the `Idempotency-Key` header to send with it. */
export type CheckoutRequest = CheckoutInput & {
    /**
     * Stable across retries of the SAME basket, new for a different one (see
     * `checkoutKeyFor`). A replay returns the same order whatever its state.
     */
    idempotencyKey?: string
}

/**
 * POST /api/v1/checkout 🔒 — places the order (PENDING_PAYMENT), holds every unit
 * of every line for 15 minutes (all or none) and starts ONE Stripe payment for the
 * order total. Retrying is safe: while the buyer has an unpaid order with live
 * holds for the same items and market, the server returns that order (same
 * charge) instead of placing a new one; the Idempotency-Key makes a lost response
 * or a double tap safe too.
 */
export function useCheckout() {
    const api = useApi()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ idempotencyKey, ...input }: CheckoutRequest) =>
            api.post<CheckoutView>(
                PAYMENT_ROUTES.checkout,
                input,
                idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
            ),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
    })
}

/**
 * POST /api/v1/checkout/:orderId/resume 🔒 — same order, same held units, same
 * charge (the one PaymentIntent of the order), with a fresh `clientToken`. Does
 * not extend the 15-minute hold.
 */
export function useResumeCheckout() {
    const api = useApi()
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (orderId: string) => api.post<CheckoutView>(PAYMENT_ROUTES.resume(orderId)),
        onSuccess: (view) => queryClient.invalidateQueries({ queryKey: orderKeys.detail(view.orderId) }),
    })
}

/** After a payment the server drops the cart row; refresh the cart and orders. */
export function useRefreshAfterPayment() {
    const queryClient = useQueryClient()
    return () => {
        queryClient.invalidateQueries({ queryKey: cartKeys.all })
        queryClient.invalidateQueries({ queryKey: orderKeys.all })
        // The code was used on this order: the cart's stored code and "Your offers" change.
        queryClient.invalidateQueries({ queryKey: couponKeys.all })
    }
}
