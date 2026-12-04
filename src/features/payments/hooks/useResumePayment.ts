import { useUser } from '@clerk/clerk-expo'

import { useRefreshAfterPayment, useResumeCheckout } from '../api/checkout'
import { PaymentSheetResult, usePaymentSheet } from './usePaymentSheet'

/**
 * "Complete payment" on an unpaid order: `POST /checkout/:orderId/resume` hands
 * back a fresh `clientToken` for the order's ONE PaymentIntent (same order, same
 * held units, same charge — single or multi-item alike), then Stripe's sheet.
 * Errors (expired hold, order no longer payable) are thrown for the screen to show.
 */
export function useResumePayment() {
    const resume = useResumeCheckout()
    const presentSheet = usePaymentSheet()
    const refreshAfterPayment = useRefreshAfterPayment()
    const { user } = useUser()

    const run = async (orderId: string): Promise<PaymentSheetResult> => {
        const view = await resume.mutateAsync(orderId)
        const result = await presentSheet(view, {
            name: user?.fullName ?? undefined,
            email: user?.primaryEmailAddress?.emailAddress,
        })
        if (result.status === 'success') refreshAfterPayment()
        return result
    }

    return { run, isPending: resume.isPending }
}
