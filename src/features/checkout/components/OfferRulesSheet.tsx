import { BlurView } from 'expo-blur'
import { CircleAlert, CircleCheck, X } from 'lucide-react-native'
import React, { useEffect } from 'react'
import { ActivityIndicator, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
    Easing,
    cancelAnimation,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg'

import { couponErrorMessage } from '@/features/payments/api/couponErrors'
import { CouponOffer } from '@/features/payments/types/payments'
import { OfferCheck } from '../hooks/useOfferEligibility'
import { formatMoney } from '../utils/money'
import { hasAmount } from '../utils/quote'
import { minimumOrderText, offerExpiryText, offerHeadline, offerRules, offerValueText } from '../utils/offers'

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' })
const RAYS = 18
const RAY_SIZE = 860
const TOOTH = 10

/**
 * The rules of one of the buyer's coupons, opened from "Available coupons", shown
 * as a paper receipt that springs up over a dimmed cart, sways gently in front of
 * slowly turning blue light rays, with sparkles twinkling around it.
 *
 * It shows what the server lists for the coupon (kind, value, minimum, end date…)
 * and the server's answer for THIS cart: the saving it quoted, or its reason for
 * refusing. "Apply code" is offered only when the server quoted the cart with the
 * code. With Reduce Motion on, nothing moves.
 */
export function OfferRulesSheet({
    offer,
    check,
    currency,
    applying,
    error,
    onApply,
    onClose,
}: {
    offer: CouponOffer | null
    check: OfferCheck | undefined
    /** The cart's market currency, for a minimum order amount. */
    currency: string | undefined
    applying: boolean
    /** Why the last Apply from here failed (the server's message). */
    error?: string | null
    onApply: (code: string) => void
    onClose: () => void
}) {
    return (
        <Modal visible={!!offer} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
            {offer && (
                <Reveal
                    offer={offer}
                    check={check}
                    currency={currency}
                    applying={applying}
                    error={error}
                    onApply={onApply}
                    onClose={onClose}
                />
            )}
        </Modal>
    )
}

function Reveal({
    offer,
    check,
    currency,
    applying,
    error,
    onApply,
    onClose,
}: {
    offer: CouponOffer
    check: OfferCheck | undefined
    currency: string | undefined
    applying: boolean
    error?: string | null
    onApply: (code: string) => void
    onClose: () => void
}) {
    const reduced = useReducedMotion()
    const insets = useSafeAreaInsets()
    const enter = useSharedValue(reduced ? 1 : 0)
    const sway = useSharedValue(0)
    const spin = useSharedValue(0)
    const glow = useSharedValue(reduced ? 1 : 0)

    useEffect(() => {
        if (reduced) return
        enter.value = withSpring(1, { damping: 11, stiffness: 120, mass: 0.9 })
        glow.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })
        sway.value = withDelay(500, withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true))
        spin.value = withRepeat(withTiming(1, { duration: 40000, easing: Easing.linear }), -1, false)
        return () => {
            cancelAnimation(sway)
            cancelAnimation(spin)
        }
    }, [reduced, enter, glow, sway, spin])

    const receiptStyle = useAnimatedStyle(() => ({
        opacity: Math.min(1, enter.value * 1.4),
        transform: [
            { translateY: (1 - enter.value) * 420 - sway.value * 8 },
            { rotate: `${-14 + enter.value * 10 + sway.value * 3}deg` },
            { scale: 0.7 + enter.value * 0.3 },
        ],
    }))
    const raysStyle = useAnimatedStyle(() => ({
        opacity: glow.value,
        transform: [{ rotate: `${spin.value * 360}deg` }, { scale: 0.6 + glow.value * 0.4 }],
    }))
    const footerStyle = useAnimatedStyle(() => ({
        opacity: enter.value,
        transform: [{ translateY: (1 - enter.value) * 40 }],
    }))

    const headline = offerHeadline(offer)
    const value = offerValueText(offer)
    const expiry = offerExpiryText(offer.expiresAt)
    const eligible = check?.status === 'eligible'
    const lines = [
        ...(value ? [value] : []),
        ...offerRules(offer, currency),
        ...(expiry ? [expiry] : []),
        'One code per order. It is checked again when you pay.',
    ]

    return (
        <View style={StyleSheet.absoluteFill}>
            <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6, 13, 33, 0.93)' }]} />

            {/* Light rays behind the receipt. */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                <Animated.View style={[{ width: RAY_SIZE, height: RAY_SIZE, marginTop: -160 }, raysStyle]}>
                    <Rays />
                </Animated.View>
            </View>

            <Sparkles reduced={reduced} />

            <ScrollView
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingTop: insets.top + 70, paddingBottom: insets.bottom + 28 }}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View style={[{ alignSelf: 'center', width: '86%', maxWidth: 330 }, receiptStyle]}>
                    <Teeth edge="top" />
                    <View style={{ backgroundColor: '#ffffff', paddingHorizontal: 18, paddingVertical: 14 }}>
                        <Text style={[styles.mono, { textAlign: 'center', fontSize: 10, letterSpacing: 2, color: '#6b7280' }]}>
                            SPECIAL OFFER
                        </Text>
                        <Rule dashed />
                        <Text
                            className="font-orbitron"
                            adjustsFontSizeToFit
                            numberOfLines={1}
                            style={{ textAlign: 'center', fontSize: 52, lineHeight: 60, color: '#111827', letterSpacing: -1 }}
                        >
                            {headline.big}
                        </Text>
                        {headline.small ? (
                            <Text style={[styles.mono, { textAlign: 'center', fontSize: 12, fontWeight: '700', color: '#111827', letterSpacing: 1.5 }]}>
                                {headline.small}
                            </Text>
                        ) : null}
                        <Rule />
                        <Text style={[styles.mono, { textAlign: 'center', fontSize: 10, letterSpacing: 1.5, color: '#374151', textTransform: 'uppercase' }]}>
                            {offer.name || 'HitBox offer'}
                        </Text>
                        <Rule double />

                        {lines.map((line, i) => (
                            <View key={line} style={{ flexDirection: 'row', gap: 8, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#d1d5db' }}>
                                <Text style={[styles.mono, { flex: 1, fontSize: 10, lineHeight: 14, color: '#111827' }]}>{line}</Text>
                                <Text style={[styles.mono, { fontSize: 10, color: '#6b7280' }]}>{String(i + 1).padStart(2, '0')}.</Text>
                            </View>
                        ))}

                        {offer.description ? (
                            <Text style={[styles.mono, { marginTop: 10, fontSize: 10, lineHeight: 14, color: '#374151' }]}>{offer.description}</Text>
                        ) : null}

                        <View
                            style={{
                                marginTop: 14,
                                borderWidth: 1.5,
                                borderStyle: 'dashed',
                                borderColor: '#2563eb',
                                borderRadius: 6,
                                paddingVertical: 8,
                                alignItems: 'center',
                                backgroundColor: '#eff6ff',
                            }}
                        >
                            <Text style={[styles.mono, { fontSize: 9, letterSpacing: 2, color: '#6b7280' }]}>YOUR CODE</Text>
                            <Text style={[styles.mono, { fontSize: 18, fontWeight: '700', letterSpacing: 3, color: '#2563eb' }]}>{offer.code}</Text>
                        </View>

                        <Text style={[styles.mono, { marginTop: 12, textAlign: 'center', fontSize: 9, letterSpacing: 2, color: '#9ca3af' }]}>
                            {offer.assignedToYou ? '★ JUST FOR YOU ★' : 'THANK YOU · HITBOX'}
                        </Text>
                    </View>
                    <Teeth edge="bottom" />
                </Animated.View>

                <Animated.View style={[{ marginTop: 28, gap: 12 }, footerStyle]}>
                    <CartAnswer check={check} currency={currency} />
                    {error ? <Text className="text-center font-syne-semibold text-[12px] leading-[17px] text-[#fca5a5]">{error}</Text> : null}

                    {eligible ? (
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={`Apply code ${offer.code}`}
                            disabled={applying}
                            onPress={() => onApply(offer.code)}
                            className={`h-[50px] items-center justify-center rounded-full ${applying ? 'bg-[#93c5fd]' : 'bg-[#2563eb]'}`}
                        >
                            {applying ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                            ) : (
                                <Text className="font-syne-bold text-[15px] text-white">Apply code</Text>
                            )}
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={onClose}
                            className="h-[50px] items-center justify-center rounded-full border border-white/40"
                        >
                            <Text className="font-syne-bold text-[15px] text-white">Got it</Text>
                        </TouchableOpacity>
                    )}
                </Animated.View>
            </ScrollView>

            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={onClose}
                hitSlop={10}
                style={{ position: 'absolute', top: insets.top + 12, left: 20 }}
                className="h-9 w-9 items-center justify-center rounded-full bg-white/15"
            >
                <X size={18} color="#ffffff" />
            </TouchableOpacity>
        </View>
    )
}

/** Blue sunburst fading out from the middle. */
function Rays() {
    const c = RAY_SIZE / 2
    const half = Math.PI / RAYS / 2
    const wedges = Array.from({ length: RAYS }, (_, i) => {
        const a = (i / RAYS) * Math.PI * 2
        const x1 = c + Math.cos(a - half) * c
        const y1 = c + Math.sin(a - half) * c
        const x2 = c + Math.cos(a + half) * c
        const y2 = c + Math.sin(a + half) * c
        return `M${c},${c} L${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} Z`
    })
    return (
        <Svg width={RAY_SIZE} height={RAY_SIZE}>
            <Defs>
                <RadialGradient id="fade" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#60a5fa" stopOpacity="0.42" />
                    <Stop offset="0.45" stopColor="#2563eb" stopOpacity="0.18" />
                    <Stop offset="1" stopColor="#2563eb" stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="core" cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor="#93c5fd" stopOpacity="0.45" />
                    <Stop offset="0.35" stopColor="#3b82f6" stopOpacity="0.12" />
                    <Stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
                </RadialGradient>
            </Defs>
            <G>
                {wedges.map((d) => (
                    <Path key={d} d={d} fill="url(#fade)" />
                ))}
            </G>
            <Rect x="0" y="0" width={RAY_SIZE} height={RAY_SIZE} fill="url(#core)" />
        </Svg>
    )
}

/** The torn zig-zag edge of the paper. */
function Teeth({ edge }: { edge: 'top' | 'bottom' }) {
    const count = 40
    const width = count * TOOTH
    let d = edge === 'top' ? `M0,${TOOTH}` : 'M0,0'
    for (let i = 0; i < count; i++) {
        const x = i * TOOTH
        d += edge === 'top' ? ` L${x + TOOTH / 2},0 L${x + TOOTH},${TOOTH}` : ` L${x + TOOTH / 2},${TOOTH} L${x + TOOTH},0`
    }
    d += edge === 'top' ? ` L${width},${TOOTH} Z` : ` L${width},0 Z`
    return (
        <View style={{ height: TOOTH, overflow: 'hidden', marginVertical: -0.5 }}>
            <Svg width={width} height={TOOTH}>
                <Path d={d} fill="#ffffff" />
            </Svg>
        </View>
    )
}

const SPARKS = [
    { top: '16%', left: '12%', size: 16, delay: 0 },
    { top: '22%', left: '84%', size: 12, delay: 400 },
    { top: '34%', left: '6%', size: 10, delay: 900 },
    { top: '42%', left: '90%', size: 18, delay: 250 },
    { top: '55%', left: '10%', size: 14, delay: 650 },
    { top: '60%', left: '82%', size: 10, delay: 1100 },
    { top: '12%', left: '62%', size: 10, delay: 1400 },
    { top: '70%', left: '24%', size: 12, delay: 500 },
] as const

function Sparkles({ reduced }: { reduced: boolean }) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {SPARKS.map((s, i) => (
                <Spark key={i} {...s} reduced={reduced} />
            ))}
        </View>
    )
}

function Spark({ top, left, size, delay, reduced }: { top: string; left: string; size: number; delay: number; reduced: boolean }) {
    const t = useSharedValue(reduced ? 0.6 : 0)
    useEffect(() => {
        if (reduced) return
        t.value = withDelay(
            delay,
            withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0, { duration: 900 })), -1, false),
        )
        return () => cancelAnimation(t)
    }, [reduced, delay, t])
    const style = useAnimatedStyle(() => ({
        opacity: 0.15 + t.value * 0.85,
        transform: [{ scale: 0.5 + t.value * 0.6 }, { rotate: `${t.value * 45}deg` }],
    }))
    return (
        <Animated.Text style={[{ position: 'absolute', top: top as `${number}%`, left: left as `${number}%`, fontSize: size, color: '#dbeafe' }, style]}>
            ✦
        </Animated.Text>
    )
}

function Rule({ dashed, double }: { dashed?: boolean; double?: boolean }) {
    return (
        <View style={{ marginVertical: 8, gap: 2 }}>
            <View style={{ borderTopWidth: dashed ? 1 : 1.5, borderStyle: dashed ? 'dashed' : 'solid', borderColor: '#111827' }} />
            {double ? <View style={{ borderTopWidth: 1.5, borderColor: '#111827' }} /> : null}
        </View>
    )
}

function CartAnswer({ check, currency }: { check: OfferCheck | undefined; currency: string | undefined }) {
    if (!check || check.status === 'checking') {
        return (
            <View className="flex-row items-center justify-center gap-2">
                <ActivityIndicator size="small" color="#93c5fd" />
                <Text className="font-syne text-[12px] text-[#cbd5e1]">Checking with your cart…</Text>
            </View>
        )
    }
    if (check.status === 'eligible') {
        return (
            <View className="items-center gap-2">
                {hasAmount(check.saving) ? (
                    <View className="flex-row items-center gap-2">
                        <Text className="font-syne-bold text-[20px] text-white">You save</Text>
                        <View className="rounded-full bg-white px-3 py-[2px]">
                            <Text className="font-syne-bold text-[20px] text-[#2563eb]">{formatMoney(check.saving, check.currency)}</Text>
                        </View>
                    </View>
                ) : null}
                <View className="flex-row items-center gap-2">
                    <CircleCheck size={14} color="#93c5fd" />
                    <Text className="font-syne-semibold text-[12px] leading-[17px] text-[#bfdbfe]">
                        {hasAmount(check.saving)
                            ? `You can use this code. It takes ${formatMoney(check.saving, check.currency)} off this order.`
                            : 'You can use this code on this order.'}
                    </Text>
                </View>
            </View>
        )
    }
    const minimum = minimumOrderText(check.error, currency)
    const text =
        check.status === 'ineligible'
            ? `${couponErrorMessage(check.error)}${minimum ? ` ${minimum}.` : ''}`
            : check.error
                ? `Couldn't check this code. ${couponErrorMessage(check.error)}`
                : 'Add an item that can be checked out to see if this code works.'
    return (
        <View className="flex-row items-start justify-center gap-2 px-2">
            <CircleAlert size={14} color="#fbbf24" />
            <Text className="flex-shrink font-syne-semibold text-[12px] leading-[17px] text-[#fcd34d]">{text}</Text>
        </View>
    )
}

const styles = StyleSheet.create({
    mono: { fontFamily: MONO },
})
