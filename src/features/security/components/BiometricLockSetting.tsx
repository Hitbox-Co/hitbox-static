import { Fingerprint, ScanFace } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Switch, Text, TouchableOpacity, View } from 'react-native'

import { loadBiometricLock, saveBiometricLock, saveBiometricMethod, useBiometricLockSetting } from '../store/biometricStore'
import {
    authenticate,
    authErrorText,
    BiometricMethod,
    BiometricSupport,
    methodLabel,
    readBiometricSupport,
} from '../utils/biometrics'

/**
 * Settings → Security: the biometric lock. The platform is checked first:
 * Android lets the buyer choose Face or Fingerprint (whichever the phone has);
 * iPhone uses Face ID. Turning the lock on — or off, or switching method — needs
 * a successful scan, so nobody can lock themselves out by mistake and nobody
 * holding the phone can switch it off.
 */
export function BiometricLockSetting() {
    const setting = useBiometricLockSetting()
    const [support, setSupport] = useState<BiometricSupport | null>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const android = Platform.OS === 'android'

    useEffect(() => {
        void loadBiometricLock()
        readBiometricSupport()
            .then(setSupport)
            .catch(() => setSupport({ methods: [], enrolled: false }))
    }, [])

    const methods = support?.methods ?? []
    // iPhone: always Face ID. Android: the saved choice if this phone still has it, else the first it has.
    const method: BiometricMethod = !android ? 'face' : methods.includes(setting.method) ? setting.method : (methods[0] ?? 'fingerprint')
    const usable = methods.length > 0 && !!support?.enrolled

    const verifyThen = async (m: BiometricMethod, save: () => Promise<void>) => {
        if (busy) return
        setBusy(true)
        setError(null)
        try {
            const result = await authenticate(m)
            if (result.ok) await save()
            else setError(authErrorText(result.error))
        } catch {
            setError("We couldn't open the unlock prompt. Try again.")
        } finally {
            setBusy(false)
        }
    }

    const onToggle = (next: boolean) => verifyThen(method, () => saveBiometricLock(next, method))

    const onPick = (m: BiometricMethod) => {
        if (m === method || busy) return
        // Off: just remember the choice. On: prove the new method works before switching to it.
        if (!setting.enabled) void saveBiometricMethod(m)
        else void verifyThen(m, () => saveBiometricLock(true, m))
    }

    const title = android ? 'Biometric Lock' : 'Face ID Lock'
    let note = android
        ? 'Ask for your face or fingerprint when you open HitBox.'
        : 'Ask for Face ID when you open HitBox.'
    if (support && methods.length === 0) {
        note = android ? 'This phone has no face or fingerprint sensor HitBox can use.' : 'Face ID is not available on this iPhone.'
    } else if (support && !support.enrolled) {
        note = android
            ? 'Set up a face or fingerprint in your phone settings first.'
            : 'Set up Face ID in your iPhone settings first.'
    }

    return (
        <View className="gap-3 p-4">
            <View className="flex-row items-center justify-between">
                <View className="flex-1 pr-4">
                    <Text className="font-syne-bold text-[14px] text-[#111827]">{title}</Text>
                    <Text className="font-syne text-[12px] text-[#6b7280]">{note}</Text>
                </View>
                {!support || busy ? (
                    <ActivityIndicator color="#2563eb" />
                ) : (
                    <Switch
                        accessibilityLabel={title}
                        value={setting.enabled}
                        disabled={!usable && !setting.enabled}
                        onValueChange={onToggle}
                        trackColor={{ false: '#dbeafe', true: '#2563eb' }}
                        thumbColor="#ffffff"
                    />
                )}
            </View>

            {/* Android only: choose the biometric. iPhone has one, Face ID. */}
            {android && usable && methods.length > 0 && (
                <View className="flex-row gap-2">
                    {methods.map((m) => {
                        const selected = m === method
                        const Icon = m === 'face' ? ScanFace : Fingerprint
                        return (
                            <TouchableOpacity
                                key={m}
                                accessibilityRole="radio"
                                accessibilityState={{ selected, disabled: busy }}
                                disabled={busy}
                                onPress={() => onPick(m)}
                                activeOpacity={0.85}
                                className={`h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded border ${selected ? 'border-[#2563eb] bg-[#eff6ff]' : 'border-[#dbeafe] bg-white'}`}
                            >
                                <Icon size={16} color={selected ? '#2563eb' : '#6b7280'} />
                                <Text className={`font-syne-bold text-[12px] ${selected ? 'text-[#2563eb]' : 'text-[#6b7280]'}`}>
                                    {methodLabel(m, 'android')}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </View>
            )}

            {android && usable && method === 'face' && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    Android shows its own unlock prompt. With Face chosen, it may also accept your fingerprint; with Fingerprint chosen, camera face unlock is not accepted.
                </Text>
            )}

            {error && <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#dc2626]">{error}</Text>}
        </View>
    )
}
