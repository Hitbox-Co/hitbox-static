import { useAddresses } from '@/features/addresses/api/addresses'
import { useActiveMarket } from '@/features/market/hooks/useActiveMarket'
import { isCouponError } from '@/features/payments/api/couponErrors'
import { useCheckoutQuote as useQuote } from '@/features/payments/api/quote'
import { BasketLine, CheckoutQuoteInput } from '@/features/payments/types/payments'
import { useCheckoutState } from '../store/checkoutStore'
import { toBasketFields } from '../utils/basket'
import { BasketQuote, normalizeQuote } from '../utils/quote'

/** Market and address a cart quote is asked for: the same ones Delivery starts from. */
export interface CartQuoteContext {
    ready: boolean
    marketId: string | undefined
    addressId: string | undefined
}

export function useCartQuoteContext(): CartQuoteContext {
    const { selectedAddressId } = useCheckoutState()
    const addressesQuery = useAddresses()
    const { market, isLoading: marketLoading } = useActiveMarket()
    const addresses = addressesQuery.data ?? []
    const address = addresses.find((a) => a.id === selectedAddressId) ?? addresses.find((a) => a.isDefault) ?? addresses[0]
    return { ready: !marketLoading && !addressesQuery.isLoading, marketId: market?.id, addressId: address?.id }
}

/** The quote body for one cart basket, the same shape Delivery sends (so the cache is shared). */
export function cartQuoteInput(
    lines: BasketLine[],
    ctx: CartQuoteContext,
    couponCode: string | null,
): CheckoutQuoteInput | null {
    if (!ctx.ready || lines.length === 0) return null
    return {
        ...toBasketFields(lines),
        marketId: ctx.marketId,
        shippingAddressId: ctx.addressId,
        billingAddressId: ctx.addressId,
        ...(couponCode ? { couponCode } : {}),
    }
}

/**
 * The live price of one brand's order in the cart, with the cart's coupon code.
 * Re-asked whenever the items, quantities, market or address change (they are
 * the query key). If the server refuses the code for THIS order (another brand,
 * below the minimum, …) the order is quoted again without it, and the refusal is
 * returned so the cart can say so: the code is never dropped silently.
 */
export function useCartGroupQuote(lines: BasketLine[], ctx: CartQuoteContext, couponCode: string | null) {
    const first = useQuote(cartQuoteInput(lines, ctx, couponCode))
    const codeRejected = !!couponCode && first.isError && isCouponError(first.error)
    const plain = useQuote(codeRejected ? cartQuoteInput(lines, ctx, null) : null)
    const query = codeRejected ? plain : first
    const basket: BasketQuote | undefined = query.data ? normalizeQuote(query.data) : undefined
    return {
        basket,
        loading: query.isLoading && query.fetchStatus !== 'idle',
        /** The code the order would be placed with: null when none, or when refused here. */
        appliedCode: couponCode && !codeRejected ? couponCode : null,
        codeRejected,
        codeError: codeRejected ? first.error : null,
    }
}
