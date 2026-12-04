import {
  MAX_LINE_QUANTITY,
  basketFingerprint,
  groupByBrand,
  isMultiItem,
  mergeLines,
  toBasketFields,
} from '../basket'

const P1 = '11111111-1111-4111-8111-111111111111'
const P2 = '22222222-2222-4222-8222-222222222222'
const V1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

describe('toBasketFields', () => {
  it('sends the old single-product body for one unit of one drop (byte-for-byte as before)', () => {
    expect(toBasketFields([{ productId: P1, variantId: null, quantity: 1 }])).toEqual({ productId: P1 })
    expect(toBasketFields([{ productId: P1, variantId: V1, quantity: 1 }])).toEqual({ productId: P1, variantId: V1 })
  })

  it('sends items, never productId, for more than one unit', () => {
    const body = toBasketFields([{ productId: P1, variantId: null, quantity: 2 }])
    expect(body).toEqual({ items: [{ productId: P1, quantity: 2 }] })
    expect(body).not.toHaveProperty('productId')
  })

  it('sends items for several drops, keeping order and variant ids', () => {
    const body = toBasketFields([
      { productId: P1, variantId: V1, quantity: 1 },
      { productId: P2, variantId: null, quantity: 3 },
    ])
    expect(body).toEqual({
      items: [
        { productId: P1, variantId: V1, quantity: 1 },
        { productId: P2, quantity: 3 },
      ],
    })
    expect(body).not.toHaveProperty('productId')
    expect(body).not.toHaveProperty('variantId')
  })

  it('merges the same drop and variant before deciding', () => {
    expect(
      toBasketFields([
        { productId: P1, variantId: null, quantity: 1 },
        { productId: P1, variantId: null, quantity: 1 },
      ]),
    ).toEqual({ items: [{ productId: P1, quantity: 2 }] })
  })

  it('refuses an empty basket', () => {
    expect(() => toBasketFields([])).toThrow()
  })
})

describe('mergeLines', () => {
  it('keeps different variants apart and clamps quantity to 1–5', () => {
    const merged = mergeLines([
      { productId: P1, variantId: V1, quantity: 4 },
      { productId: P1, variantId: null, quantity: 1 },
      { productId: P1, variantId: V1, quantity: 4 },
      { productId: P2, variantId: null, quantity: 0 },
    ])
    expect(merged).toEqual([
      { productId: P1, variantId: V1, quantity: MAX_LINE_QUANTITY },
      { productId: P1, variantId: null, quantity: 1 },
      { productId: P2, variantId: null, quantity: 1 },
    ])
  })
})

describe('isMultiItem', () => {
  it('is false only for one unit of one drop', () => {
    expect(isMultiItem([{ productId: P1, variantId: null, quantity: 1 }])).toBe(false)
    expect(isMultiItem([{ productId: P1, variantId: null, quantity: 2 }])).toBe(true)
    expect(
      isMultiItem([
        { productId: P1, variantId: null, quantity: 1 },
        { productId: P2, variantId: null, quantity: 1 },
      ]),
    ).toBe(true)
  })
})

describe('basketFingerprint (Idempotency-Key reuse)', () => {
  const a = [
    { productId: P1, variantId: null, quantity: 1 },
    { productId: P2, variantId: V1, quantity: 2 },
  ]

  it('is the same for the same basket in any order', () => {
    expect(basketFingerprint(a, 'm1', 'addr')).toBe(basketFingerprint([...a].reverse(), 'm1', 'addr'))
  })

  it('changes with quantity, market or address', () => {
    const base = basketFingerprint(a, 'm1', 'addr')
    expect(basketFingerprint([a[0], { ...a[1], quantity: 3 }], 'm1', 'addr')).not.toBe(base)
    expect(basketFingerprint(a, 'm2', 'addr')).not.toBe(base)
    expect(basketFingerprint(a, 'm1', 'other')).not.toBe(base)
  })
})

describe('groupByBrand', () => {
  const rows = [{ productId: 'a' }, { productId: 'b' }, { productId: 'c' }, { productId: 'd' }, { productId: 'e' }]
  const orgs: Record<string, string | null | undefined> = { a: 'org1', b: 'org2', c: 'org1', d: null, e: undefined }

  it('puts one brand in one group, first-seen order', () => {
    const groups = groupByBrand(rows, (id) => orgs[id])
    expect(groups.map((g) => [g.key, g.rows.map((r) => r.productId)])).toEqual([
      ['org1', ['a', 'c']],
      ['org2', ['b']],
      ['none', ['d']],
      ['unknown:e', ['e']],
    ])
  })

  it('never groups two drops whose brand is unknown', () => {
    const groups = groupByBrand([{ productId: 'x' }, { productId: 'y' }], () => undefined)
    expect(groups).toHaveLength(2)
  })
})
