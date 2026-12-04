jest.mock('@clerk/clerk-expo', () => ({ useAuth: jest.fn() }))

import { ApiRequestError } from '@/lib/api'
import { errorProductId, paymentErrorMessage } from '../errors'

const err = (code: string, details?: unknown, status = 400) => new ApiRequestError(status, { code, message: 'server text', details })
const names: Record<string, string> = { p1: 'Cobalt Mind', p2: 'Tour Poster' }
const nameOf = (id: string) => names[id]

describe('paymentErrorMessage — multi-item codes', () => {
  it('explains a basket refused because multi-item checkout is off', () => {
    expect(paymentErrorMessage(err('PAYMENTS_MULTI_ITEM_DISABLED'))).toMatch(/one item at a time/i)
  })

  it('tells the buyer to check out each brand on its own', () => {
    expect(paymentErrorMessage(err('ORDERS_MIXED_ORGANIZATIONS'))).toMatch(/different brands/i)
  })

  it('asks to pay again after a reused Idempotency-Key', () => {
    expect(paymentErrorMessage(err('ORDERS_CHECKOUT_KEY_REUSED', undefined, 409))).toMatch(/tap pay again/i)
  })

  it('asks which item to refund when the line is missing', () => {
    expect(paymentErrorMessage(err('PAYMENTS_ORDER_LINE_REQUIRED'))).toMatch(/choose the item/i)
  })
})

describe('paymentErrorMessage — naming the item', () => {
  it('names the drop that is not sold in the region', () => {
    expect(paymentErrorMessage(err('ORDERS_NO_PRICE', { productIds: ['p2'] }), nameOf)).toBe(
      '“Tour Poster” is not available in your region. Remove it or change region.',
    )
    expect(paymentErrorMessage(err('ORDERS_NO_PRICE', { productIds: ['p1', 'p2'] }), nameOf)).toMatch(/“Cobalt Mind”, “Tour Poster” are not available/)
  })

  it('says how many are left when there are not enough', () => {
    expect(paymentErrorMessage(err('ORDERS_OUT_OF_STOCK', { productId: 'p1', requested: 3, available: 1 }, 409), nameOf)).toBe(
      'Only 1 of “Cobalt Mind” left (you asked for 3). Lower the quantity and try again. Nothing was held.',
    )
  })

  it('names a sold-out drop', () => {
    expect(paymentErrorMessage(err('ORDERS_OUT_OF_STOCK', { productId: 'p2', requested: 1, available: 0 }, 409), nameOf)).toMatch(/^“Tour Poster” is sold out/)
  })

  it('falls back to the old sentences without names (single-item flow unchanged)', () => {
    expect(paymentErrorMessage(err('ORDERS_NO_PRICE'))).toBe('Not available in your region')
    expect(paymentErrorMessage(err('ORDERS_OUT_OF_STOCK', undefined, 409))).toBe('Sold out — check back soon.')
    expect(paymentErrorMessage(err('ORDERS_NOT_PURCHASABLE', { productId: 'p1' }))).toBe('This drop is not on sale right now.')
  })

  it('never shows the server message for a known code', () => {
    expect(paymentErrorMessage(err('ORDERS_MIXED_ORGANIZATIONS'))).not.toContain('server text')
  })
})

describe('errorProductId', () => {
  it('reads the one product an error is about', () => {
    expect(errorProductId(err('ORDERS_OUT_OF_STOCK', { productId: 'p1' }))).toBe('p1')
    expect(errorProductId(err('ORDERS_NO_PRICE', { productIds: ['p2'] }))).toBe('p2')
    expect(errorProductId(err('ORDERS_NO_PRICE', { productIds: ['p1', 'p2'] }))).toBeNull()
    expect(errorProductId(new Error('x'))).toBeNull()
  })
})
