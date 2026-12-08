jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
  supportedAuthenticationTypesAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}))

import { authErrorText, authOptionsFor, methodLabel, methodsFor } from '../biometrics'

const FINGER = 1
const FACE = 2

describe('methodsFor: platform first, then the hardware', () => {
  it('Android offers face and fingerprint when the phone has both', () => {
    expect(methodsFor('android', [FINGER, FACE])).toEqual(['face', 'fingerprint'])
  })

  it('Android offers only what the phone has', () => {
    expect(methodsFor('android', [FINGER])).toEqual(['fingerprint'])
    expect(methodsFor('android', [FACE])).toEqual(['face'])
    expect(methodsFor('android', [])).toEqual([])
  })

  it('iPhone is Face ID only, never fingerprint', () => {
    expect(methodsFor('ios', [FACE])).toEqual(['face'])
    expect(methodsFor('ios', [FINGER])).toEqual([])
    expect(methodsFor('ios', [FINGER, FACE])).toEqual(['face'])
  })

  it('web has none', () => {
    expect(methodsFor('web', [FINGER, FACE])).toEqual([])
  })
})

describe('methodLabel', () => {
  it('names the method per platform', () => {
    expect(methodLabel('face', 'android')).toBe('Face unlock')
    expect(methodLabel('fingerprint', 'android')).toBe('Fingerprint')
    expect(methodLabel('face', 'ios')).toBe('Face ID')
  })
})

describe('authOptionsFor', () => {
  it('Android: fingerprint accepts only strong biometrics, face allows weak (camera) face unlock', () => {
    expect(authOptionsFor('fingerprint', 'android', 33).biometricsSecurityLevel).toBe('strong')
    expect(authOptionsFor('face', 'android', 33).biometricsSecurityLevel).toBe('weak')
  })

  it('Android 9/10 never asks for strong + PIN fallback (androidx refuses it and the app crashes)', () => {
    expect(authOptionsFor('fingerprint', 'android', 29).biometricsSecurityLevel).toBe('weak')
    expect(authOptionsFor('fingerprint', 'android', 28).biometricsSecurityLevel).toBe('weak')
    expect(authOptionsFor('fingerprint', 'android', 30).biometricsSecurityLevel).toBe('strong')
  })

  it('keeps the phone PIN as a fallback on both platforms', () => {
    expect(authOptionsFor('face', 'ios').disableDeviceFallback).toBe(false)
    expect(authOptionsFor('fingerprint', 'android').disableDeviceFallback).toBe(false)
  })

  it('iOS asks for Face ID', () => {
    expect(authOptionsFor('face', 'ios').promptMessage).toMatch(/Face ID/)
  })
})

describe('authErrorText', () => {
  it('is silent when the buyer cancels', () => {
    expect(authErrorText('user_cancel')).toBeNull()
  })

  it('explains a phone with nothing set up', () => {
    expect(authErrorText('not_enrolled')).toMatch(/set up/i)
  })
})
