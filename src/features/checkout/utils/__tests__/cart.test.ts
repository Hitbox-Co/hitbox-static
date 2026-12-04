import type { CartItemView } from '../../types/checkout'
import { checkoutLinesOf, groupLabel, isCheckoutable, rowsSubtotals } from '../cart'

const row = (over: Partial<CartItemView> & { price?: { amount: string; currency: string; marketId?: string }; purchasable?: boolean; artist?: string }): CartItemView => ({
  id: `row-${over.productId}`,
  productId: over.productId ?? 'p',
  variant: over.variant ?? null,
  quantity: over.quantity,
  addedAt: '2026-12-01T00:00:00Z',
  product: {
    id: over.productId ?? 'p',
    name: `Drop ${over.productId}`,
    imageUrl: null,
    rarity: null,
    artist: over.artist ? { id: over.artist, name: over.artist, slug: over.artist } : null,
    price: over.price ? { ...over.price, isFree: false } : null,
    totalSupply: 10,
    mintedCount: 0,
    rewardPoints: null,
    status: 'ACTIVE',
    isViewable: true,
    isPurchasable: over.purchasable ?? true,
    unavailableReason: over.purchasable === false ? 'NOT_AVAILABLE_IN_REGION' : null,
    variants: [],
  },
})

describe('isCheckoutable', () => {
  it('needs the drop on sale and priced in the selected market', () => {
    expect(isCheckoutable(row({ productId: 'a', price: { amount: '1', currency: 'INR', marketId: 'in' } }), 'in')).toBe(true)
    expect(isCheckoutable(row({ productId: 'a', price: { amount: '1', currency: 'USD', marketId: 'us' } }), 'in')).toBe(false)
    expect(isCheckoutable(row({ productId: 'a', purchasable: false }), 'in')).toBe(false)
  })
})

describe('checkoutLinesOf', () => {
  it('keeps each row quantity (missing = 1) and the variant, skipping rows that cannot be bought', () => {
    const lines = checkoutLinesOf(
      [
        row({ productId: 'a', quantity: 3, variant: { id: 'v', label: 'Size M' } }),
        row({ productId: 'b' }),
        row({ productId: 'c', purchasable: false }),
      ],
      null,
    )
    expect(lines).toEqual([
      { productId: 'a', variantId: 'v', variantLabel: 'Size M', quantity: 3 },
      { productId: 'b', variantId: null, variantLabel: null, quantity: 1 },
    ])
  })
})

describe('rowsSubtotals', () => {
  it('multiplies price by quantity, one entry per currency', () => {
    expect(
      rowsSubtotals([
        row({ productId: 'a', quantity: 2, price: { amount: '100.50', currency: 'INR' } }),
        row({ productId: 'b', price: { amount: '10.00', currency: 'INR' } }),
        row({ productId: 'c', price: { amount: '5.00', currency: 'USD' } }),
      ]),
    ).toEqual([
      { currency: 'INR', amount: '211.00' },
      { currency: 'USD', amount: '5.00' },
    ])
  })
})

describe('groupLabel', () => {
  it('names a group by its artists', () => {
    expect(groupLabel([row({ productId: 'a', artist: 'Kaze' }), row({ productId: 'b', artist: 'Kaze' })])).toBe('Kaze')
    expect(groupLabel([row({ productId: 'a', artist: 'Kaze' }), row({ productId: 'b', artist: 'Aya' })])).toBe('Kaze, Aya')
    expect(groupLabel([row({ productId: 'a' })])).toBeNull()
  })
})
