import * as SecureStore from 'expo-secure-store'
import { useSyncExternalStore } from 'react'

import { BiometricMethod } from '../utils/biometrics'

/**
 * The biometric lock setting, kept on this phone only (SecureStore). It is a
 * device preference, not an account one: a new phone starts unlocked.
 */
export interface BiometricLockState {
    /** False until the stored setting has been read: the app must not draw its content before then. */
    loaded: boolean
    enabled: boolean
    method: BiometricMethod
    /**
     * The buyer was recognised since the app last locked (on the lock screen, or
     * by the scan Settings asks for). False on every launch: only a real scan
     * opens the app, never the setting loading or the sign-in restoring.
     */
    unlocked: boolean
}

const KEY = 'hitbox.biometric-lock'

let state: BiometricLockState = { loaded: false, enabled: false, method: 'fingerprint', unlocked: false }
const listeners = new Set<() => void>()
const set = (next: BiometricLockState) => {
    state = next
    listeners.forEach((l) => l())
}

const parse = (raw: string | null): { enabled: boolean; method: BiometricMethod } => {
    try {
        const v = raw ? JSON.parse(raw) : null
        return {
            enabled: v?.enabled === true,
            method: v?.method === 'face' ? 'face' : 'fingerprint',
        }
    } catch {
        return { enabled: false, method: 'fingerprint' }
    }
}

let loading: Promise<void> | null = null
/** Reads the stored setting once. A read failure means "no lock" rather than an app nobody can open. */
export function loadBiometricLock(): Promise<void> {
    loading ??= SecureStore.getItemAsync(KEY)
        .then((raw) => set({ ...state, loaded: true, ...parse(raw) }))
        .catch(() => set({ ...state, loaded: true }))
    return loading
}

/** Saved after a successful scan (Settings asks for one), so the app counts as unlocked now. */
export async function saveBiometricLock(enabled: boolean, method: BiometricMethod): Promise<void> {
    await SecureStore.setItemAsync(KEY, JSON.stringify({ enabled, method }))
    set({ ...state, loaded: true, enabled, method, unlocked: true })
}

/** Saves only the Android method choice while the lock is off (no scan was asked for). */
export async function saveBiometricMethod(method: BiometricMethod): Promise<void> {
    await SecureStore.setItemAsync(KEY, JSON.stringify({ enabled: state.enabled, method }))
    set({ ...state, loaded: true, method })
}

/** True: the buyer was just recognised. False: lock again (back from a long time in the background). */
export function setBiometricUnlocked(unlocked: boolean) {
    if (state.unlocked !== unlocked) set({ ...state, unlocked })
}

export function getBiometricLock(): BiometricLockState {
    return state
}

const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => {
        listeners.delete(l)
    }
}

export function useBiometricLockSetting(): BiometricLockState {
    return useSyncExternalStore(subscribe, () => state, () => state)
}
