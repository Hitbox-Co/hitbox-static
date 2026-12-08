import { ApiRequestError } from '@/lib/api'
import {
  couponErrorMessage,
  couponReasonText,
  isCouponError,
  isCouponRateLimited,
} from '@/features/payments/api/couponErrors'
import type { CheckoutQuote } from '@/features/payments/types/payments'
import { basketFingerprint } from '../basket'
import { discountLabel, hasAmount, normalizeQuote } from '../quote'

const discounted: CheckoutQuote = {
  productId: 'p1',
  variantId: null,
  marketId: 'm-in',
  currency: 'INR',
  unitPrice: '1499.00',
  subtotal: '1338.39',
  taxType: 'GST',
  taxRate: '12.000',
  taxAmount: '160.61',
  shippingAmount: '0.00',
  totalAmount: '1349.10',
  availability: 'IN_STOCK',
  unavailableReason: null,
  billingAddressRequired: false,
  discount: {
    couponCode: 'SPRING10',
    applied: [{ campaignKey: 'spring', couponCode: 'SPRING10', type: 'PERCENTAGE', amount: '149.90' }],
    totalAmount: '149.90',
  },
  lines: [
    {
      productId: 'p1',
      variantId: null,
      quantity: 1,
      unitPrice: '1499.00',
      lineSubtotal: '1499.00',
      taxType: 'GST',
      taxRate: '12.000',
      taxAmount: '144.55',
      shippingAmount: '0.00',
      discountAmount: '149.90',
      lineTotal: '1349.10',
      availability: 'IN_STOCK',
      unavailableReason: null,
    },
  ],
  totals: {
    subtotal: '1499.00',
    taxAmount: '144.55',
    shippingAmount: '0.00',
    discountAmount: '149.90',
    totalAmount: '1349.10',
  },
}

describe('normalizeQuote with a discount', () => {
  it("keeps the server's discount and amounts as they are", () => {
    const q = normalizeQuote(discounted)
    expect(q.discount?.couponCode).toBe('SPRING10')
    expect(q.totals.discountAmount).toBe('149.90')
    expect(q.totals.totalAmount).toBe('1349.10')
    expect(q.lines[0].discountAmount).toBe('149.90')
  })

  it('has no discount on a quote without one', () => {
    const { discount, lines, totals, ...old } = discounted
    void discount; void lines; void totals
    const q = normalizeQuote(old)
    expect(q.discount).toBeNull()
    expect(q.totals.discountAmount).toBe('0.00')
  })
})

describe('discountLabel / hasAmount', () => {
  it('names a typed code, never an automatic campaign key', () => {
    expect(discountLabel(discounted.discount)).toBe('Discount · SPRING10')
    // NEWYEAR2027 is a campaign name, not a code: showing it made buyers type it in.
    expect(
      discountLabel({ couponCode: null, applied: [{ campaignKey: 'NEWYEAR2027', couponCode: null, type: 'FIXED', amount: '200.00' }], totalAmount: '200.00' }),
    ).toBe('Offer applied')
    expect(
      discountLabel({
        couponCode: 'SPRING10',
        applied: [
          { campaignKey: 'spring', couponCode: 'SPRING10', type: 'PERCENTAGE', amount: '100.00' },
          { campaignKey: 'NEWYEAR2027', couponCode: null, type: 'FIXED', amount: '200.00' },
        ],
        totalAmount: '300.00',
      }),
    ).toBe('Discount · SPRING10 + offer')
    expect(discountLabel({ couponCode: null, applied: [], totalAmount: '0.00' })).toBe('Offer applied')
  })

  it('treats "0.00" as nothing taken off', () => {
    expect(hasAmount('0.00')).toBe(false)
    expect(hasAmount('149.90')).toBe(true)
    expect(hasAmount(undefined)).toBe(false)
  })
})

describe('basketFingerprint with a coupon', () => {
  const lines = [{ productId: 'p1', variantId: null, quantity: 1 }]

  it('is unchanged without a code', () => {
    expect(basketFingerprint(lines, 'm', 'a', null)).toBe(basketFingerprint(lines, 'm', 'a'))
  })

  it('differs for another code or none, so the Idempotency-Key is never reused across codes', () => {
    const none = basketFingerprint(lines, 'm', 'a')
    const a = basketFingerprint(lines, 'm', 'a', 'SPRING10')
    const b = basketFingerprint(lines, 'm', 'a', 'SUMMER5')
    expect(a).not.toBe(none)
    expect(a).not.toBe(b)
    // The server reads codes case-insensitively.
    expect(basketFingerprint(lines, 'm', 'a', ' spring10 ')).toBe(a)
  })
})

describe('coupon errors', () => {
  const err = (status: number, code: string, message = '') => new ApiRequestError(status, { code, message })

  it("shows the server's message for a coupon error", () => {
    const e = err(400, 'COUPON_EXPIRED', 'This code has expired.')
    expect(isCouponError(e)).toBe(true)
    expect(couponErrorMessage(e)).toBe('This code has expired.')
  })

  it('knows DISCOUNT_COVERS_TOTAL is about the coupon', () => {
    expect(isCouponError(err(400, 'DISCOUNT_COVERS_TOTAL', 'x'))).toBe(true)
    expect(isCouponError(err(400, 'ORDERS_OUT_OF_STOCK', 'x'))).toBe(false)
  })

  it('asks the buyer to wait on 429', () => {
    const e = err(429, 'RATE_LIMITED', 'slow down')
    expect(isCouponRateLimited(e)).toBe(true)
    expect(couponErrorMessage(e)).toMatch(/wait a minute/i)
  })

  it('turns a stored reason code into a sentence', () => {
    expect(couponReasonText('COUPON_USAGE_LIMIT_REACHED')).toBe('This code has been fully redeemed.')
    expect(couponReasonText('SOMETHING_NEW')).toBe('This code can no longer be used.')
  })
})
