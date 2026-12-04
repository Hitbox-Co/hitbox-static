import { useUser } from '@clerk/clerk-expo'

import { useCheckout, useRefreshAfterPayment } from '@/features/payments/api/checkout'
import { usePaymentSheet } from '@/features/payments/hooks/usePaymentSheet'
import { BasketLine } from '@/features/payments/types/payments'
import { apiErrorCode } from '@/lib/api-errors'
import { checkoutActions, checkoutKeyFor, endCheckoutAttempt } from '../store/checkoutStore'
import { basketFingerprint, toBasketFields } from '../utils/basket'

export type PayOutcome =
    /** Stripe took the payment; the server still has to mark the order PAID (poll it). */
    | { kind: 'paid'; orderId: string }
    /** Declined: the server cancels the order, so trying again is a new checkout. */
    | { kind: 'failed'; orderId: string; message: string }
    /** The sheet was closed: the order stays PENDING_PAYMENT, every unit held ~15 min. */
    | { kind: 'closed'; orderId: string }

/**
 * After these, the order under the current key can never be paid, so the next
 * Pay must not replay it.
 */
const ENDS_ATTEMPT = new Set(['PAYMENTS_ORDER_NOT_PAYABLE', 'PAYMENTS_RESERVATION_EXPIRED', 'ORDERS_OUT_OF_STOCK'])

/**
 * Places the order for a basket (`POST /checkout`, one order, one PaymentIntent
 * for the whole basket) and shows Stripe's ONE payment sheet for it — Apple Pay /
 * Google Pay appear there when the device and Stripe account allow, as before.
 *
 * Idempotency-Key: one per attempt at one basket (see `checkoutKeyFor`), kept when
 * the sheet is merely closed (Pay again resumes the same order), replaced after a
 * payment, a decline, or an expired/unpayable order. ORDERS_CHECKOUT_KEY_REUSED is
 * retried once with a fresh key. Other errors are thrown for the screen to show.
 */
export function usePayBasket() {
    const checkout = useCheckout()
    const presentSheet = usePaymentSheet()
    const refreshAfterPayment = useRefreshAfterPayment()
    const { user } = useUser()

    return async (basket: { lines: BasketLine[]; marketId: string; addressId: string }): Promise<PayOutcome> => {
        const fingerprint = basketFingerprint(basket.lines, basket.marketId, basket.addressId)
        const send = () =>
            checkout.mutateAsync({
                ...toBasketFields(basket.lines),
                marketId: basket.marketId,
                shippingAddressId: basket.addressId,
                billingAddressId: basket.addressId,
                termsAccepted: true,
                idempotencyKey: checkoutKeyFor(fingerprint),
            })

        let view
        try {
            try {
                view = await send()
            } catch (err) {
                if (apiErrorCode(err) !== 'ORDERS_CHECKOUT_KEY_REUSED') throw err
                endCheckoutAttempt()
                view = await send()
            }
        } catch (err) {
            const code = apiErrorCode(err)
            if (code === 'PAYMENTS_MULTI_ITEM_DISABLED') checkoutActions.markMultiItemOff()
            if (code && (ENDS_ATTEMPT.has(code) || code === 'ORDERS_CHECKOUT_KEY_REUSED')) endCheckoutAttempt()
            throw err
        }

        const result = await presentSheet(view, {
            name: user?.fullName ?? undefined,
            email: user?.primaryEmailAddress?.emailAddress,
        })
        if (result.status === 'success') {
            endCheckoutAttempt()
            refreshAfterPayment()
            return { kind: 'paid', orderId: view.orderId }
        }
        if (result.status === 'failed') {
            endCheckoutAttempt()
            return { kind: 'failed', orderId: view.orderId, message: result.message }
        }
        return { kind: 'closed', orderId: view.orderId }
    }
}
