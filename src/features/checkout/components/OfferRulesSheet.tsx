import { CircleAlert, CircleCheck, X } from 'lucide-react-native'
import React, { useEffect } from 'react'
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSequence,
    withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { couponErrorMessage } from '@/features/payments/api/couponErrors'
import { CouponOffer } from '@/features/payments/types/payments'
import { OfferCheck } from '../hooks/useOfferEligibility'
import { formatMoney } from '../utils/money'
import { hasAmount } from '../utils/quote'
import { minimumOrderText, offerExpiryText, offerHeadline, offerRules, offerValueText } from '../utils/offers'

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' })
const SPIN_MS = 2000

/**
 * The rules of one of the buyer's coupons, opened from "Available coupons": a plain
 * white card over a dimmed cart that turns side to side one full 360° as it opens.
 * Tapping the card turns it once more. With Reduce Motion on, it just appears.
 *
 * It shows what the server lists for the coupon (kind, value, minimum, end date…)
 * and the server's answer for THIS cart: the saving it quoted, or its reason for
 * refusing. "Apply code" is offered only when the server quoted the cart with the code.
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
                <Card offer={offer} check={check} currency={currency} applying={applying} error={error} onApply={onApply} onClose={onClose} />
            )}
        </Modal>
    )
}

function Card({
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
    const turn = useSharedValue(reduced ? 1 : 0)

    useEffect(() => {
        if (!reduced) turn.value = withTiming(1, { duration: SPIN_MS, easing: Easing.inOut(Easing.quad) })
    }, [reduced, turn])

    /** Tap the card: one more full turn. */
    const spin = () => {
        if (reduced) return
        turn.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }))
    }

    const cardStyle = useAnimatedStyle(() => ({
        opacity: Math.min(1, 0.3 + turn.value * 3),
        transform: [{ perspective: 1200 }, { rotateY: `${(turn.value - 1) * 360}deg` }],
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
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)' }]}>
            <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
            <ScrollView
                contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View style={[{ alignSelf: 'center', width: '100%', maxWidth: 360 }, cardStyle]}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Spin the coupon" onPress={spin}>
                        <View className="gap-5 rounded-[20px] bg-white p-6">
                            <View className="flex-row items-start justify-between">
                                <View className="flex-1 gap-1">
                                    <Text className="font-syne text-[11px] uppercase tracking-[1.5px] text-[#9ca3af]">{offer.name || 'Offer'}</Text>
                                    <Text className="font-syne-bold text-[40px] leading-[46px] text-[#111827]">{headline.big}</Text>
                                    {headline.small ? (
                                        <Text className="font-syne text-[13px] lowercase text-[#6b7280]">{headline.small}</Text>
                                    ) : null}
                                </View>
                                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
                                    <X size={20} color="#9ca3af" />
                                </TouchableOpacity>
                            </View>

                            <View className="gap-2">
                                {lines.map((line) => (
                                    <Text key={line} className="font-syne text-[13px] leading-[19px] text-[#374151]">
                                        {line}
                                    </Text>
                                ))}
                                {offer.description ? (
                                    <Text className="font-syne text-[13px] leading-[19px] text-[#6b7280]">{offer.description}</Text>
                                ) : null}
                            </View>

                            <View className="items-center rounded-[12px] border border-dashed border-[#d1d5db] py-3">
                                <Text style={{ fontFamily: MONO, fontSize: 18, fontWeight: '700', letterSpacing: 3, color: '#111827' }}>{offer.code}</Text>
                            </View>

                            <CartAnswer check={check} currency={currency} />
                            {error ? <Text className="font-syne text-[12px] leading-[17px] text-[#dc2626]">{error}</Text> : null}

                            {eligible ? (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={`Apply code ${offer.code}`}
                                    disabled={applying}
                                    onPress={() => onApply(offer.code)}
                                    activeOpacity={0.85}
                                    className={`h-[50px] items-center justify-center rounded-full ${applying ? 'bg-[#93c5fd]' : 'bg-[#2563eb]'}`}
                                >
                                    {applying ? (
                                        <ActivityIndicator size="small" color="#ffffff" />
                                    ) : (
                                        <Text className="font-syne-bold text-[15px] text-white">Apply code</Text>
                                    )}
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    </Pressable>
                </Animated.View>
            </ScrollView>
        </View>
    )
}

function CartAnswer({ check, currency }: { check: OfferCheck | undefined; currency: string | undefined }) {
    if (!check || check.status === 'checking') {
        return (
            <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color="#9ca3af" />
                <Text className="font-syne text-[12px] text-[#6b7280]">Checking with your cart…</Text>
            </View>
        )
    }
    if (check.status === 'eligible') {
        return (
            <View className="flex-row items-start gap-2">
                <CircleCheck size={14} color="#2563eb" />
                <Text className="flex-shrink font-syne-semibold text-[12px] leading-[17px] text-[#2563eb]">
                    {hasAmount(check.saving)
                        ? `You can use this code. It takes ${formatMoney(check.saving, check.currency)} off this order.`
                        : 'You can use this code on this order.'}
                </Text>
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
        <View className="flex-row items-start gap-2">
            <CircleAlert size={14} color="#d97706" />
            <Text className="flex-shrink font-syne-semibold text-[12px] leading-[17px] text-[#b45309]">{text}</Text>
        </View>
    )
}
