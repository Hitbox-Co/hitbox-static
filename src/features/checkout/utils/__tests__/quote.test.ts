import type { CheckoutQuote } from '@/features/payments/types/payments'
import { normalizeQuote, quoteLineFor } from '../quote'

const single: CheckoutQuote = {
  productId: 'p1',
  variantId: null,
  marketId: 'm-in',
  currency: 'INR',
  unitPrice: '1120.00',
  subtotal: '1000.00',
  taxType: 'GST',
  taxRate: '12.000',
  taxAmount: '120.00',
  shippingAmount: '60.00',
  totalAmount: '1180.00',
  availability: 'IN_STOCK',
  unavailableReason: null,
  billingAddressRequired: true,
}

const basket: CheckoutQuote = {
  ...single,
  totalAmount: '3460.00',
  lines: [
    {
      productId: 'p1',
      variantId: null,
      quantity: 2,
      unitPrice: '1120.00',
      lineSubtotal: '2240.00',
      taxType: 'GST',
      taxRate: '12.000',
      taxAmount: '240.00',
      shippingAmount: '60.00',
      lineTotal: '2300.00',
      availability: 'IN_STOCK',
      unavailableReason: null,
    },
    {
      productId: 'p2',
      variantId: 'v2',
      quantity: 1,
      unitPrice: '1100.00',
      lineSubtotal: '1100.00',
      taxType: 'GST',
      taxRate: '18.000',
      taxAmount: '167.80',
      shippingAmount: '60.00',
      lineTotal: '1160.00',
      availability: 'SOLD_OUT',
      unavailableReason: 'SOLD_OUT',
    },
  ],
  totals: {
    subtotal: '3340.00',
    taxAmount: '407.80',
    shippingAmount: '120.00',
    discountAmount: '0.00',
    totalAmount: '3460.00',
  },
}

describe('normalizeQuote', () => {
  it('reads a multi-item quote from lines and totals (per-line amounts, one total)', () => {
    const q = normalizeQuote(basket)
    expect(q.perLine).toBe(true)
    expect(q.lines).toHaveLength(2)
    expect(q.totals.totalAmount).toBe('3460.00')
    expect(q.totals.shippingAmount).toBe('120.00')
  })

  it('takes the worst line as the availability', () => {
    expect(normalizeQuote(basket).availability).toBe('SOLD_OUT')
    const notOnSale = { ...basket, lines: [basket.lines![0], { ...basket.lines![1], availability: 'NOT_ON_SALE' as const }] }
    expect(normalizeQuote(notOnSale).availability).toBe('NOT_ON_SALE')
  })

  it('turns an old single quote into one line: tax-inclusive subtotal, shipping on top', () => {
    const q = normalizeQuote(single)
    expect(q.perLine).toBe(false)
    expect(q.lines).toEqual([
      expect.objectContaining({ productId: 'p1', quantity: 1, lineSubtotal: '1120.00', lineTotal: '1180.00', shippingAmount: '60.00' }),
    ])
    expect(q.totals).toEqual({
      subtotal: '1120.00',
      taxAmount: '120.00',
      shippingAmount: '60.00',
      discountAmount: '0.00',
      totalAmount: '1180.00',
    })
  })
})

describe('quoteLineFor', () => {
  it('finds a line by drop and variant', () => {
    const q = normalizeQuote(basket)
    expect(quoteLineFor(q, 'p2', 'v2')?.unitPrice).toBe('1100.00')
    expect(quoteLineFor(q, 'p2', null)).toBeUndefined()
    expect(quoteLineFor(undefined, 'p1', null)).toBeUndefined()
  })
})
