// Reanimated's own mock needs the native worklets runtime, which Jest does not have.
// A plain stand-in: animated views are views, every animation lands on its end value.
jest.mock('react-native-reanimated', () => {
  const { Text, View } = require('react-native')
  const id = (v: unknown) => v
  return {
    __esModule: true,
    default: { View, Text },
    Easing: { linear: id, quad: id, cubic: id, sin: id, in: id, out: id, inOut: id, back: () => id },
    cancelAnimation: () => {},
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => true,
    useSharedValue: (v: unknown) => ({ value: v }),
    withDelay: (_: number, v: unknown) => v,
    withRepeat: id,
    withSequence: (...v: unknown[]) => v[v.length - 1],
    withSpring: id,
    withTiming: id,
  }
})
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-blur', () => ({ BlurView: () => null }))

import { fireEvent, render, screen } from '@testing-library/react-native'
import React from 'react'

import { ApiRequestError } from '@/lib/api'
import { OfferRulesSheet } from '../OfferRulesSheet'

const offer = { code: 'SPRING10', name: 'Spring sale', type: 'PERCENTAGE', percentBps: 1000, expiresAt: '2026-12-31T10:00:00.000Z' }

describe('OfferRulesSheet', () => {
  it('shows the rules and lets an eligible code be applied', () => {
    const onApply = jest.fn()
    render(
      <OfferRulesSheet
        offer={offer}
        check={{ status: 'eligible', saving: '249.90', currency: 'INR' }}
        currency="INR"
        applying={false}
        onApply={onApply}
        onClose={jest.fn()}
      />,
    )
    expect(screen.getByText('10% off')).toBeTruthy()
    expect(screen.getByText('Valid until 31 Dec 2026')).toBeTruthy()
    expect(screen.getByText(/takes ₹249.90 off this order/)).toBeTruthy()
    fireEvent.press(screen.getByLabelText('Apply code SPRING10'))
    expect(onApply).toHaveBeenCalledWith('SPRING10')
  })

  it("shows the server's reason and offers no Apply for a code the cart doesn't qualify for", () => {
    const error = new ApiRequestError(400, {
      code: 'MINIMUM_ORDER_NOT_MET',
      message: 'Your order is below the minimum for this code.',
      details: { minimumMinor: 1000000 },
    })
    render(
      <OfferRulesSheet
        offer={offer}
        check={{ status: 'ineligible', error }}
        currency="INR"
        applying={false}
        onApply={jest.fn()}
        onClose={jest.fn()}
      />,
    )
    expect(screen.getByText(/below the minimum for this code\. Minimum order ₹10,000\.00\./)).toBeTruthy()
    expect(screen.queryByLabelText('Apply code SPRING10')).toBeNull()
  })
})
