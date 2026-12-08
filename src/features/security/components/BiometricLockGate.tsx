import { Fingerprint, ScanFace } from 'lucide-react-native'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, type AppStateStatus, BackHandler, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

import { loadBiometricLock, setBiometricUnlocked, useBiometricLockSetting } from '../store/biometricStore'
import { isRelockPaused } from '../store/relockPause'
import { authenticate, authErrorText, methodLabel } from '../utils/biometrics'

/**
 * Back from the background after this long → locked again. Short trips out of
 * the app (Google / Apple sign-in, Stripe's 3-D Secure page, a glance at a
 * message) do not lock it, so a payment or a claim is never interrupted.
 */
export const RELOCK_AFTER_MS = 30_000

/**
 * The biometric lock: a full-screen cover over the whole app, drawn last in the
 * root layout. Locks on a cold start and when the app comes back after
 * `RELOCK_AFTER_MS` in the background (not on `inactive`: Face ID itself and
 * system sheets make the app inactive for a moment). Applies only to a
 * signed-in user who turned it on in Settings → Security.
 *
 * It hides the app from someone holding the unlocked phone; it does not sign
 * anyone out, and the Clerk session is untouched.
 */
export function BiometricLockGate({ active, ready }: { active: boolean; ready: boolean }) {
    const setting = useBiometricLockSetting()
    // Unlocked only by a real scan (here or in Settings); every launch starts locked.
    const locked = !setting.unlocked
    // Tracked as state so the first prompt waits for the app to be in front, however late Android reports it.
    const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState ?? 'active')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const leftAt = useRef<number | null>(null)
    const prompted = useRef(false)

    useEffect(() => {
        // A new app screen is a new launch: clearing the phone's RAM or swiping the app
        // away recreates it, sometimes in a process Android kept alive, where an earlier
        // "unlocked" would otherwise survive. Lock, then read the setting.
        setBiometricUnlocked(false)
        void loadBiometricLock()
    }, [])

    useEffect(() => {
        const sub = AppState.addEventListener('change', (next) => {
            // Android reports "background" whenever another screen covers the app: Stripe's
            // payment sheet, the unlock PIN screen. Those trips are ours, so they never relock.
            if (next === 'background') leftAt.current = isRelockPaused() ? null : Date.now()
            if (next === 'active') {
                if (leftAt.current != null && Date.now() - leftAt.current > RELOCK_AFTER_MS) {
                    setBiometricUnlocked(false)
                    setError(null)
                    prompted.current = false
                }
                leftAt.current = null
            }
            setAppState(next)
        })
        return () => sub.remove()
    }, [])

    const on = active && setting.enabled
    const showing = !setting.loaded || (on && locked)

    const unlock = useCallback(async () => {
        if (busy) return
        setBusy(true)
        setError(null)
        try {
            const result = await authenticate(setting.method)
            if (result.ok) setBiometricUnlocked(true)
            else setError(authErrorText(result.error))
        } catch {
            setError("We couldn't open the unlock prompt. Try again.")
        } finally {
            setBusy(false)
        }
    }, [busy, setting.method])

    // Ask once by itself each time it locks: after the launch screen has gone and the app is in front.
    useEffect(() => {
        if (on && locked && ready && setting.loaded && appState === 'active' && !prompted.current) {
            prompted.current = true
            void unlock()
        }
    }, [on, locked, ready, setting.loaded, appState, unlock])

    // 4. Hardware back must not reach the app underneath while it is locked.
    useEffect(() => {
        if (!(on && locked)) return
        const sub = BackHandler.addEventListener('hardwareBackPress', () => true)
        return () => sub.remove()
    }, [on, locked])

    if (!showing) return null

    // Not read yet: a plain cover for the few milliseconds SecureStore takes, so nothing private flashes.
    if (!setting.loaded) return <View style={StyleSheet.absoluteFill} className="bg-[#f6f9fc]" />

    const Icon = setting.method === 'face' ? ScanFace : Fingerprint
    const label = methodLabel(setting.method)
    const screen = (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center gap-6 bg-[#f6f9fc] px-8">
            <View className="size-[84px] items-center justify-center rounded-full border border-[#bfdbfe] bg-[#eff6ff]">
                <Icon size={40} color="#2563eb" />
            </View>
            <View className="items-center gap-2">
                <Text className="font-orbitron text-[22px] text-[#111827]">HitBox is locked</Text>
                <Text className="text-center font-syne text-[13px] leading-[19px] text-[#6b7280]">{`Use ${label} to open the app.`}</Text>
            </View>
            {error && <Text className="text-center font-syne-semibold text-xs leading-[17px] text-[#dc2626]">{error}</Text>}
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Unlock with ${label}`}
                disabled={busy}
                onPress={unlock}
                activeOpacity={0.85}
                className="h-[52px] w-full flex-row items-center justify-center gap-2 rounded-[30px] bg-[#2563eb]"
            >
                {busy ? <ActivityIndicator color="#ffffff" /> : <Text className="font-syne-bold text-[14px] text-white">{`Unlock with ${label}`}</Text>}
            </TouchableOpacity>
        </View>
    )
    // During launch it sits under the intro animation as a plain view. Once the app is up
    // it is a full-screen Modal, so a sheet that was open (filters, region…) cannot draw
    // over it, and back does nothing.
    if (!ready) return screen
    return (
        <Modal visible animationType="none" transparent={false} statusBarTranslucent onRequestClose={() => {}}>
            {screen}
        </Modal>
    )
}
