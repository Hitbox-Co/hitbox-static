import { ApiRequestError } from '@/lib/api'
import { minimumOrderText, minorDigits, offerExpiryText, offerHeadline, offerRules, offerValueText } from '../offers'

describe('offerValueText', () => {
  it("shows the server's percentage, never a computed amount", () => {
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: 1000 })).toBe('10% off')
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: 1250 })).toBe('12.5% off')
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: null })).toBe('Percentage off')
  })

  it('names the other kinds and says nothing for an unknown one', () => {
    expect(offerValueText({ type: 'FIXED_AMOUNT', percentBps: null })).toBe('Amount off your order')
    expect(offerValueText({ type: 'FIXED_AMOUNT', percentBps: null, fixedMinor: 20000, currency: 'INR' })).toBe('₹200.00 off')
    expect(offerValueText({ type: 'FREE_SHIPPING', percentBps: null })).toBe('Free delivery')
    expect(offerValueText({ type: 'SOMETHING_NEW', percentBps: null })).toBeNull()
  })
})

describe('offerExpiryText', () => {
  it('reads the end date, or nothing without one', () => {
    expect(offerExpiryText('2026-12-31T10:00:00.000Z')).toMatch(/^Valid until 31 Dec 2026$/)
    expect(offerExpiryText(null)).toBeNull()
    expect(offerExpiryText('not a date')).toBeNull()
  })
})

describe('minimumOrderText', () => {
  const minimum = (details: unknown) => new ApiRequestError(400, { code: 'MINIMUM_ORDER_NOT_MET', message: 'x', details })

  it("turns the server's minimumMinor (paise) into an amount", () => {
    expect(minimumOrderText(minimum({ minimumMinor: 1000000 }), 'INR')).toBe('Minimum order ₹10,000.00')
  })

  it('is null for another error, a missing amount or no currency', () => {
    expect(minimumOrderText(new ApiRequestError(400, { code: 'COUPON_EXPIRED', message: 'x' }), 'INR')).toBeNull()
    expect(minimumOrderText(minimum(undefined), 'INR')).toBeNull()
    expect(minimumOrderText(minimum({ minimumMinor: 500 }), undefined)).toBeNull()
  })

  it('knows a currency without cents', () => {
    expect(minorDigits('INR')).toBe(2)
    expect(minorDigits('JPY')).toBe(0)
  })
})

describe('offerRules', () => {
  const base = { code: 'SPRING10', name: 'Spring', type: 'PERCENTAGE', percentBps: 1000, expiresAt: null }

  it("reads the region list's rules, in the market's currency when the coupon has none", () => {
    expect(
      offerRules({ ...base, scope: 'PRODUCT', currency: null, maxDiscountMinor: 50000, minOrderMinor: 200000, firstOrderOnly: true, newUserOnly: true, assignedToYou: true }, 'INR'),
    ).toEqual([
      'Takes off at most ₹500.00.',
      'Minimum order ₹2,000.00.',
      'Only on some items (selected drops, artists or collections).',
      'Only for your first order.',
      'Only for new customers.',
      'Given to your account only.',
    ])
  })

  it('has nothing extra for a plain order-wide code, or one from the assigned list without rule fields', () => {
    expect(offerRules({ ...base, scope: 'ORDER', maxDiscountMinor: null, minOrderMinor: null, firstOrderOnly: false, newUserOnly: false, assignedToYou: false }, 'INR')).toEqual([])
    expect(offerRules(base, 'INR')).toEqual([])
  })
})

describe('offerHeadline', () => {
  it("is the receipt's big line, from the server's fields", () => {
    expect(offerHeadline({ type: 'PERCENTAGE', percentBps: 1000 })).toEqual({ big: '−10%', small: 'OFF YOUR ORDER' })
    expect(offerHeadline({ type: 'FIXED_AMOUNT', percentBps: null, fixedMinor: 20000, currency: 'INR' }).big).toBe('−₹200')
    expect(offerHeadline({ type: 'FREE_SHIPPING', percentBps: null })).toEqual({ big: 'FREE', small: 'DELIVERY' })
    expect(offerHeadline({ type: 'FIXED_AMOUNT', percentBps: null }).big).toBe('OFFER')
  })
})
