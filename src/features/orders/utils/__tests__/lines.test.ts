import type { BuyerOrderDetail, BuyerOrderLine } from '../../types/order'
import { hasSeveralLines, orderLinesOf, orderTotal, orderUnitCount, partialRefundAmount, refundAmountFor, refundsOfLine } from '../lines'

const product = (id: string) => ({ id, name: `Drop ${id}`, code: id.toUpperCase(), imageUrl: null, artistName: 'Kaze' })

const line = (id: string, position: number, over: Partial<BuyerOrderLine> = {}): BuyerOrderLine => ({
  id,
  position,
  product: product(`p-${id}`),
  variantLabel: null,
  quantity: 1,
  unitPrice: '1120.00',
  subtotal: '1120.00',
  taxRate: '12.000',
  taxAmount: '120.00',
  shippingAmount: '60.00',
  discountAmount: '0.00',
  lineTotal: '1180.00',
  refundedAmount: '0.00',
  shippingProvider: null,
  refundable: '1180.00',
  canRequestRefund: true,
  refundBlockedReason: null,
  ...over,
})

const order = (over: Partial<BuyerOrderDetail> = {}): BuyerOrderDetail =>
  ({
    id: 'o1',
    reference: 'HB-1',
    status: 'DELIVERED',
    statusLabel: 'Delivered',
    placedAt: '2026-12-01T00:00:00Z',
    deliveredAt: null,
    product: product('first'),
    variantLabel: 'Size M',
    quantity: 1,
    amount: '2499.00',
    currency: 'INR',
    unitPrice: '2499.00',
    refunds: [],
    actions: {
      canCancel: false,
      canResumePayment: false,
      canRequestRefund: true,
      refundBlockedReason: null,
      returnWindowEndsAt: null,
      canTrack: false,
      canDownloadInvoice: false,
    },
    ...over,
  }) as BuyerOrderDetail

describe('orderLinesOf', () => {
  it('reads an order without lines as its one top-level line (older orders / servers)', () => {
    const lines = orderLinesOf(order())
    expect(lines).toHaveLength(1)
    expect(lines[0]).toEqual(
      expect.objectContaining({ id: null, quantity: 1, lineTotal: '2499.00', canRequestRefund: true, variantLabel: 'Size M' }),
    )
    expect(orderLinesOf(order({ lines: [] }))).toHaveLength(1)
  })

  it('lists every line in position order with its own refund state', () => {
    const lines = orderLinesOf(
      order({ lines: [line('b', 2, { canRequestRefund: false, refundBlockedReason: 'REFUND_IN_PROGRESS' }), line('a', 1)] }),
    )
    expect(lines.map((l) => l.id)).toEqual(['a', 'b'])
    expect(lines[1]).toEqual(expect.objectContaining({ canRequestRefund: false, refundBlockedReason: 'REFUND_IN_PROGRESS' }))
  })
})

describe('order totals and units', () => {
  it('counts every unit and uses totals for the charge', () => {
    const o = order({
      lines: [line('a', 1, { quantity: 2 }), line('b', 2)],
      totals: { subtotal: '3360.00', taxAmount: '360.00', shippingAmount: '120.00', discountAmount: '0.00', totalAmount: '3480.00', refundedAmount: '0.00', currency: 'INR' },
    })
    expect(hasSeveralLines(o)).toBe(true)
    expect(orderUnitCount(o)).toBe(3)
    expect(orderTotal(o)).toBe('3480.00')
    expect(orderTotal(order())).toBe('2499.00')
    expect(hasSeveralLines(order({ lines: [line('a', 1, { quantity: 3 })] }))).toBe(false)
  })
})

describe('partialRefundAmount', () => {
  const totals = (refundedAmount: string) => ({
    subtotal: '0', taxAmount: '0', shippingAmount: '0', discountAmount: '0', totalAmount: '3480.00', refundedAmount, currency: 'INR',
  })

  it('shows the refunded amount while the order is only partly refunded', () => {
    expect(partialRefundAmount(order({ totals: totals('1180.00') }))).toBe('1180.00')
  })

  it('is null when nothing, or everything (REFUNDED), was refunded', () => {
    expect(partialRefundAmount(order({ totals: totals('0.00') }))).toBeNull()
    expect(partialRefundAmount(order({ status: 'REFUNDED', totals: totals('3480.00') }))).toBeNull()
    expect(partialRefundAmount(order())).toBeNull()
  })
})

describe('refundsOfLine', () => {
  const refund = (id: string, orderLineId: string | null) =>
    ({ id, orderLineId, status: 'REQUESTED' }) as BuyerOrderDetail['refunds'][number]

  it('keeps one line’s refunds in a multi-item order, all of them otherwise', () => {
    const refunds = [refund('r1', 'a'), refund('r2', 'b')]
    const multi = order({ lines: [line('a', 1), line('b', 2)], refunds })
    expect(refundsOfLine(multi, 'b').map((r) => r.id)).toEqual(['r2'])
    expect(refundsOfLine(order({ refunds }), null)).toHaveLength(2)
  })
})

describe('refundAmountFor', () => {
  const view = orderLinesOf(order({ lines: [line('a', 1, { quantity: 3, unitPrice: '1000.00', refundable: '1500.00' }), line('b', 2)] }))[0]

  it('asks for nothing when every unit comes back (the server defaults to what is left)', () => {
    expect(refundAmountFor(view, 3)).toBeUndefined()
  })

  it('asks for the units’ price, capped at what is left on the line', () => {
    expect(refundAmountFor(view, 1)).toBe('1000.00')
    expect(refundAmountFor(view, 2)).toBe('1500.00')
  })
})
