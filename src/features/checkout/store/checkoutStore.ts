import { randomUUID } from 'expo-crypto'
import { useSyncExternalStore } from 'react'

import { BasketLine } from '@/features/payments/types/payments'
import { mergeLines } from '../utils/basket'

/** One line of the basket being checked out, plus the variant's label for the item rows. */
export interface CheckoutLine extends BasketLine {
    /** The chosen variant's label ("Size M"). */
    variantLabel: string | null
}

/**
 * Where the buyer is in the cart → checkout flow. In-memory and per session: it
 * holds only the in-progress choices. Addresses, prices and orders are server
 * state (`features/addresses`, `features/payments`) and are never copied here.
 */
interface CheckoutState {
    /**
     * What is being bought: one line from Buy Now or "Buy just this", or one brand's
     * rows from the cart. Empty when nothing is.
     */
    lines: CheckoutLine[]
    /**
     * The saved address the order ships to and is billed from (`Address.id`).
     * Null until the buyer picks one; the Delivery step falls back to their default.
     */
    selectedAddressId: string | null
    /**
     * The server answered PAYMENTS_MULTI_ITEM_DISABLED this session: only one unit
     * of one drop per order. The cart then offers one-at-a-time checkout.
     */
    multiItemOff: boolean
    /**
     * The coupon code sent with this basket's quotes and checkout, carried over
     * from the cart. Only what to SEND: the server re-checks it every time and
     * decides the discount. Null when none, or after the buyer chose to go on
     * without it.
     */
    couponCode: string | null
}

let state: CheckoutState = {
    lines: [],
    selectedAddressId: null,
    multiItemOff: false,
    couponCode: null,
}

/**
 * The `Idempotency-Key` for the basket being paid for. Kept out of `state` on
 * purpose: it never changes what is drawn.
 *
 * The server answers a repeated key with the SAME order whatever has happened to
 * it since (paid, cancelled), and refuses it for a different basket
 * (ORDERS_CHECKOUT_KEY_REUSED). So the key lives exactly as long as one attempt
 * at one basket: kept across retries and a closed payment sheet, replaced when the
 * basket changes and after the attempt ends (paid, declined, expired).
 */
let attempt: { fingerprint: string; key: string } | null = null

const listeners = new Set<() => void>()
const set = (patch: Partial<CheckoutState>) => {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
}

export const checkoutActions = {
    /** Buy Now, and "Buy just this" on a cart row: one drop, one unit. */
    startWith(
        productId: string,
        variantLabel: string | null = null,
        variantId: string | null = null,
        couponCode: string | null = null,
    ) {
        checkoutActions.startWithLines([{ productId, variantId, variantLabel, quantity: 1 }], couponCode)
    },
    /** One brand's rows from the cart, each with its quantity, and the cart's coupon code if it applies. */
    startWithLines(lines: CheckoutLine[], couponCode: string | null = null) {
        const labels = new Map(lines.map((l) => [`${l.productId}|${l.variantId ?? ''}`, l.variantLabel]))
        const merged = mergeLines(lines).map((l) => ({
            ...l,
            variantLabel: labels.get(`${l.productId}|${l.variantId ?? ''}`) ?? null,
        }))
        attempt = null
        set({ lines: merged, couponCode })
    },
    clearCart() {
        attempt = null
        set({ lines: [], couponCode: null })
    },
    /**
     * Change the code sent with this checkout. Null = the buyer agreed to go on
     * without it (after the server refused it); the quote is asked again.
     */
    setCouponCode(code: string | null) {
        if (state.couponCode !== code) set({ couponCode: code })
    },
    selectAddress(id: string | null) {
        set({ selectedAddressId: id })
    },
    markMultiItemOff() {
        if (!state.multiItemOff) set({ multiItemOff: true })
    },
}

/**
 * The Idempotency-Key for a checkout of the basket `fingerprint` (see
 * `basketFingerprint`): the same key while the basket is unchanged, a fresh one
 * when it differs.
 */
export function checkoutKeyFor(fingerprint: string): string {
    if (attempt?.fingerprint !== fingerprint) attempt = { fingerprint, key: randomUUID() }
    return attempt.key
}

/** The attempt is over (paid, declined, expired, or the key was refused): the next Pay gets a new key. */
export function endCheckoutAttempt() {
    attempt = null
}

export function getCheckoutState(): CheckoutState {
    return state
}

const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function useCheckoutState(): CheckoutState {
    return useSyncExternalStore(subscribe, () => state, () => state)
}
