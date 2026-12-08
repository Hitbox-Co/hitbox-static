import * as LocalAuthentication from 'expo-local-authentication'
import { Platform } from 'react-native'

import { withoutRelock } from '../store/relockPause'

/**
 * Which biometric unlocks the app.
 *
 * - **Android** offers a choice of `face` or `fingerprint`, from what the phone supports.
 * - **iOS** uses Face ID only (`face`).
 */
export type BiometricMethod = 'face' | 'fingerprint'

export const isAndroid = () => Platform.OS === 'android'

/** "Face unlock" / "Fingerprint" on Android, "Face ID" on iPhone. */
export function methodLabel(method: BiometricMethod, os: string = Platform.OS): string {
    if (os === 'ios') return 'Face ID'
    return method === 'face' ? 'Face unlock' : 'Fingerprint'
}

/**
 * The methods this device can offer, decided by platform FIRST:
 * Android → face and/or fingerprint (whichever the hardware supports);
 * iOS → Face ID only (an iPhone with only Touch ID gets none).
 * `supported` is `supportedAuthenticationTypesAsync()`.
 */
export function methodsFor(os: string, supported: LocalAuthentication.AuthenticationType[]): BiometricMethod[] {
    const face = supported.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
    const finger = supported.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
    if (os === 'android') {
        const out: BiometricMethod[] = []
        if (face) out.push('face')
        if (finger) out.push('fingerprint')
        return out
    }
    if (os === 'ios') return face ? ['face'] : []
    return []
}

export interface BiometricSupport {
    /** What the buyer can choose here (see `methodsFor`). Empty: no biometric lock on this device. */
    methods: BiometricMethod[]
    /** At least one biometric is set up in the phone's settings. */
    enrolled: boolean
}

export async function readBiometricSupport(): Promise<BiometricSupport> {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') return { methods: [], enrolled: false }
    const [hardware, enrolled, supported] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        LocalAuthentication.supportedAuthenticationTypesAsync(),
    ])
    return { methods: hardware ? methodsFor(Platform.OS, supported) : [], enrolled }
}

/**
 * The system prompt options for a method.
 *
 * Android's prompt picks the sensor itself; the app can only say how strong a
 * biometric it accepts. Fingerprint → `strong` (Class 3 only, which keeps out the
 * camera face unlock most phones have); face → `weak` (Class 2 too, so face
 * unlock is allowed). iOS has one option: Face ID.
 *
 * The phone's PIN / passcode stays as a fallback after failed attempts, so a wet
 * finger or a mask never locks the buyer out of their own app.
 */
export function authOptionsFor(
    method: BiometricMethod,
    os: string = Platform.OS,
    apiLevel: number = typeof Platform.Version === 'number' ? Platform.Version : 0,
): LocalAuthentication.LocalAuthenticationOptions {
    if (os === 'android') {
        // Android 9 and 10 (API 28-29) cannot combine "strong biometric only" with the PIN
        // fallback: androidx throws and the app crashes. There, accept any biometric.
        const strongAllowed = apiLevel >= 30
        return {
            promptMessage: 'Unlock HitBox',
            promptSubtitle: method === 'face' ? 'Look at your phone' : 'Touch the fingerprint sensor',
            cancelLabel: 'Cancel',
            biometricsSecurityLevel: method === 'fingerprint' && strongAllowed ? 'strong' : 'weak',
            disableDeviceFallback: false,
        }
    }
    return { promptMessage: 'Unlock HitBox with Face ID', cancelLabel: 'Cancel', disableDeviceFallback: false }
}

/** Shows the system prompt. True when the buyer was recognised. */
export async function authenticate(method: BiometricMethod): Promise<{ ok: boolean; error?: string }> {
    // The PIN fallback is a separate screen on older Androids: leaving for it must not relock.
    const result = await withoutRelock(() => LocalAuthentication.authenticateAsync(authOptionsFor(method)))
    return result.success ? { ok: true } : { ok: false, error: result.error }
}

/** A sentence for a failed prompt; null when the buyer simply cancelled. */
export function authErrorText(error: string | undefined): string | null {
    switch (error) {
        case 'user_cancel':
        case 'system_cancel':
        case 'app_cancel':
            return null
        case 'not_enrolled':
            return 'No face or fingerprint is set up on this phone. Add one in your phone settings.'
        case 'passcode_not_set':
            return 'Set a screen lock (PIN or passcode) on your phone first.'
        case 'lockout':
            return 'Too many attempts. Unlock your phone with its PIN, then try again.'
        case 'not_available':
            return 'Biometrics are not available right now.'
        default:
            return "We couldn't recognise you. Try again."
    }
}
