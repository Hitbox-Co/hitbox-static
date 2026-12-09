import { AvailableCoupon } from '@/features/payments/types/payments'

/**
 * Coupons shown to every buyer under "Have a code?", next to the ones the server
 * assigns to their account (`GET /coupons/available`). The backend has no public
 * coupon list, so these are listed here by hand: add one entry per public code.
 *
 * Only the label lives here. Whether a code works for a cart, and what it takes
 * off, is always the server's answer (quote with `couponCode`): the buyer sees
 * Eligible or "Not for this cart" and can apply only an eligible one.
 *
 *   { code: 'SPRING10', name: 'Spring sale', type: 'PERCENTAGE', percentBps: 1000, expiresAt: null }
 *
 * `type` is PERCENTAGE | FIXED_AMOUNT | FREE_SHIPPING; `percentBps` is basis points
 * (1000 = 10%) for a percentage and null otherwise.
 */
export const PUBLIC_COUPONS: AvailableCoupon[] = []
