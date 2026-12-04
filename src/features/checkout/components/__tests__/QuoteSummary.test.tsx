import { render } from '@testing-library/react-native'
import React from 'react'

// The layout pieces only: the real module pulls in the cart button (API, auth, stores).
jest.mock('../CheckoutParts', () => {
  const { Text, View } = require('react-native')
  const Row = ({ label, value }: { label: string; value: string }) => (
    <View>
      <Text>{label}</Text>
      <Text>{value}</Text>
    </View>
  )
  return { AmountRow: Row, TotalRow: Row, Divider: () => null }
})

import type { CheckoutQuote } from '@/features/payments/types/payments'
import { QuoteSummary, unavailableText } from '../QuoteSummary'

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
  shippingAmount: '0.00',
  totalAmount: '1120.00',
  availability: 'IN_STOCK',
  unavailableReason: null,
  billingAddressRequired: true,
}

const line = (productId: string, quantity: number, over: Partial<NonNullable<CheckoutQuote['lines']>[number]> = {}) => ({
  productId,
  variantId: null,
  quantity,
  unitPrice: '1120.00',
  lineSubtotal: (1120 * quantity).toFixed(2),
  taxType: 'GST' as const,
  taxRate: '12.000',
  taxAmount: (120 * quantity).toFixed(2),
  shippingAmount: '60.00',
  lineTotal: (1120 * quantity + 60).toFixed(2),
  availability: 'IN_STOCK' as const,
  unavailableReason: null,
  ...over,
})

const basket: CheckoutQuote = {
  ...single,
  totalAmount: '3480.00',
  lines: [line('p1', 2), line('p2', 1)],
  totals: { subtotal: '3360.00', taxAmount: '360.00', shippingAmount: '120.00', discountAmount: '0.00', totalAmount: '3480.00' },
}

const names: Record<string, string> = { p1: 'Cobalt Mind', p2: 'Tour Poster' }
const nameOf = (id: string) => names[id]

describe('QuoteSummary', () => {
  it('renders one unit of one drop as before (price before tax, tax included, total)', () => {
    const { queryByText, getByText } = render(<QuoteSummary quote={single} />)
    expect(getByText('Price before tax')).toBeTruthy()
    expect(getByText('Includes GST · 12%')).toBeTruthy()
    expect(queryByText(/×/)).toBeNull()
  })

  it('renders one row per line with its quantity, then the totals', () => {
    const { getByText } = render(<QuoteSummary quote={basket} nameOf={nameOf} />)
    expect(getByText('Cobalt Mind × 2')).toBeTruthy()
    expect(getByText('Tour Poster × 1')).toBeTruthy()
    expect(getByText('Items · 3 (tax included)')).toBeTruthy()
    expect(getByText('Delivery')).toBeTruthy()
    expect(getByText('Total · INR')).toBeTruthy()
  })
})

describe('unavailableText', () => {
  it('names each line that holds the basket up', () => {
    const blocked: CheckoutQuote = {
      ...basket,
      lines: [line('p1', 3, { availability: 'SOLD_OUT', unavailableReason: 'SOLD_OUT' }), line('p2', 1, { availability: 'NOT_ON_SALE', unavailableReason: 'CLOSED' })],
    }
    expect(unavailableText(blocked, nameOf)).toBe('“Cobalt Mind”: not enough left for 3. Lower the quantity.\n“Tour Poster”: this drop has closed.')
  })

  it('keeps the old sentence for a single drop', () => {
    expect(unavailableText({ ...single, availability: 'SOLD_OUT', unavailableReason: 'SOLD_OUT' })).toBe('Sold out — check back soon.')
    expect(unavailableText(single)).toBeNull()
  })
})
