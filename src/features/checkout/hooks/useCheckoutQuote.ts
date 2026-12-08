import { useEffect } from 'react'

import { useAddresses } from '@/features/addresses/api/addresses'
import { Address } from '@/features/addresses/types/address'
import { useActiveMarket } from '@/features/market/hooks/useActiveMarket'
import { marketActions } from '@/features/market/store/marketStore'
import { useCheckoutQuote as useQuote } from '@/features/payments/api/quote'
import { isCouponError } from '@/features/payments/api/couponErrors'
import { CheckoutQuoteInput } from '@/features/payments/types/payments'
import { checkoutActions, useCheckoutState } from '../store/checkoutStore'
import { toBasketFields } from '../utils/basket'
import { normalizeQuote } from '../utils/quote'

/**
 * The checkout's server-side view of one basket (one drop, or one brand's rows): the buyer's address (the one
 * they picked, else their default), the active market (automatic from the address
 * and device region, or the one they chose), and the live quote for all of it.
 * Price, tax and currency all come from the quote — `totalAmount` is exactly what
 * the card is charged — so the screens never compute money themselves.
 */
export function useCheckoutPlan() {
    const { lines, selectedAddressId, couponCode } = useCheckoutState()
    const addressesQuery = useAddresses()
    const { market, isLoading: marketLoading } = useActiveMarket()

    const addresses = addressesQuery.data ?? []
    const address: Address | undefined =
        addresses.find((a) => a.id === selectedAddressId) ?? addresses.find((a) => a.isDefault) ?? addresses[0]

    // Wait for the market so the first quote is already in the right currency.
    // One unit of one drop is sent as the old single-product body; anything more as `items`.
    const input: CheckoutQuoteInput | null =
        lines.length > 0 && !marketLoading
            ? {
                ...toBasketFields(lines),
                marketId: market?.id,
                shippingAddressId: address?.id,
                billingAddressId: address?.id,
                // Re-sent with every re-quote (items, market, address); the server decides the discount.
                ...(couponCode ? { couponCode } : {}),
            }
            : null
    const quoteQuery = useQuote(input)
    const quote = quoteQuery.data
    // Old and new servers read the same way: per-line amounts and totals.
    const basket = quote ? normalizeQuote(quote) : undefined

    // The quote says which market its price belongs to. If that is not the one we
    // asked for, trust the server: adopt it, so every screen agrees (the quote key
    // changes with it, which refetches).
    useEffect(() => {
        if (quote && market && quote.marketId !== market.id) marketActions.chooseManual(quote.marketId)
    }, [quote, market])

    // The code was refused for this basket (expired, not for this market, …). Never
    // dropped silently: the screen shows why and lets the buyer go on without it.
    const couponRejected = quoteQuery.isError && !!couponCode && isCouponError(quoteQuery.error)

    return {
        couponCode,
        couponRejected,
        /** The buyer agreed to continue without the code: re-quote without it. */
        dropCoupon: () => checkoutActions.setCouponCode(null),
        address,
        addresses,
        addressesLoading: addressesQuery.isLoading,
        addressesError: addressesQuery.isError,
        input,
        market,
        quote,
        basket,
        quoteLoading: quoteQuery.isLoading,
        quoteError: (quoteQuery.isError ? quoteQuery.error : null) as unknown,
        refetchQuote: quoteQuery.refetch,
    }
}
