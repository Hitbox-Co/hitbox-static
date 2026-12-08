import { ApiRequestError } from '@/lib/api'
import { describeApiError } from '@/lib/api-errors'

/**
 * The coupon error codes (HTTP 400, `error.code`) from `payments-api.md`,
 * "Coupons and discounts". The same codes can come from `/coupons/validate`,
 * `/checkout/quote`, `PUT /cart/coupon` and `POST /checkout` (a code that was
 * valid at quote time can lose its last use before the order is placed).
 */
export const COUPON_ERROR_CODES = new Set([
    'INVALID_COUPON',
    'COUPON_NOT_STARTED',
    'COUPON_EXPIRED',
    'COUPON_INACTIVE',
    'COUPON_USAGE_LIMIT_REACHED',
    'USER_USAGE_LIMIT_REACHED',
    'MINIMUM_ORDER_NOT_MET',
    'MARKET_NOT_SUPPORTED',
    'CURRENCY_MISMATCH',
    'PRODUCT_NOT_ELIGIBLE',
    'USER_NOT_ELIGIBLE',
    'FIRST_ORDER_ONLY',
    'NEW_USER_ONLY',
    'COUPON_NOT_COMBINABLE',
    'EXCLUDED_PRODUCT_IN_CART',
    'DISCOUNT_COVERS_TOTAL',
])

/** The request was refused because of the coupon (not the basket, address or payment). */
export function isCouponError(err: unknown): boolean {
    return err instanceof ApiRequestError && COUPON_ERROR_CODES.has(err.error.code)
}

/** Too many code attempts (10 a minute). Never retried automatically. */
export function isCouponRateLimited(err: unknown): boolean {
    return err instanceof ApiRequestError && err.status === 429
}

/**
 * `GET /cart/coupon` answers a bare `reason` code, not a message. These are the
 * server's own buyer-facing sentences for those codes (backend
 * `packages/discounts/src/domain/errors.ts`), used only to show that reason.
 */
const REASON_TEXT: Record<string, string> = {
    INVALID_COUPON: 'This code is not valid.',
    COUPON_NOT_STARTED: 'This offer has not started yet.',
    COUPON_EXPIRED: 'This code has expired.',
    COUPON_INACTIVE: 'This code is not active right now.',
    COUPON_USAGE_LIMIT_REACHED: 'This code has been fully redeemed.',
    USER_USAGE_LIMIT_REACHED: 'You have already used this code the maximum number of times.',
    MINIMUM_ORDER_NOT_MET: 'Your order is below the minimum for this code.',
    MARKET_NOT_SUPPORTED: 'This code is not available in your region.',
    CURRENCY_MISMATCH: 'This code does not apply to this currency.',
    PRODUCT_NOT_ELIGIBLE: 'None of the items in your cart qualify for this code.',
    USER_NOT_ELIGIBLE: 'You are not eligible for this code.',
    FIRST_ORDER_ONLY: 'This code is only for your first order.',
    NEW_USER_ONLY: 'This code is only for new customers.',
    COUPON_NOT_COMBINABLE: 'This code cannot be combined with another offer.',
    EXCLUDED_PRODUCT_IN_CART: 'This code cannot be used with an item in your cart.',
    DISCOUNT_COVERS_TOTAL: 'This discount would make the order free, which is not supported.',
}

/** The sentence for a stored code's `reason`. */
export function couponReasonText(reason: string | null | undefined): string {
    return (reason && REASON_TEXT[reason]) || 'This code can no longer be used.'
}

/**
 * A sentence for a failed coupon call. A coupon error shows the server's own
 * message (written for the buyer); a 429 asks the buyer to wait.
 */
export function couponErrorMessage(err: unknown): string {
    if (isCouponRateLimited(err)) return 'Too many code attempts. Wait a minute and try again.'
    if (err instanceof ApiRequestError && COUPON_ERROR_CODES.has(err.error.code)) {
        return err.error.message || couponReasonText(err.error.code)
    }
    return describeApiError(err, "Couldn't check that code. Please try again.")
}
