import { ApiRequestError } from '@/lib/api'
import { minimumOrderText, minorDigits, offerExpiryText, offerValueText } from '../offers'

describe('offerValueText', () => {
  it("shows the server's percentage, never a computed amount", () => {
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: 1000 })).toBe('10% off')
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: 1250 })).toBe('12.5% off')
    expect(offerValueText({ type: 'PERCENTAGE', percentBps: null })).toBe('Percentage off')
  })

  it('names the other kinds and says nothing for an unknown one', () => {
    expect(offerValueText({ type: 'FIXED_AMOUNT', percentBps: null })).toBe('Amount off your order')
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
