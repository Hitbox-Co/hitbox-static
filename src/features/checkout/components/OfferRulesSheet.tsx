import { CircleAlert, CircleCheck, TicketPercent } from 'lucide-react-native'
import React from 'react'
import { ActivityIndicator, Modal, Pressable, Text, TouchableOpacity, View } from 'react-native'

import { couponErrorMessage } from '@/features/payments/api/couponErrors'
import { CouponOffer } from '@/features/payments/types/payments'
import { OfferCheck } from '../hooks/useOfferEligibility'
import { formatMoney } from '../utils/money'
import { hasAmount } from '../utils/quote'
import { minimumOrderText, offerExpiryText, offerRules, offerValueText } from '../utils/offers'

/**
 * The rules of one of the buyer's offers, opened from "Your offers". Shows what
 * the server lists for it (name, kind, end date) and the server's answer for
 * THIS cart: the saving it quoted, or its reason for refusing. "Apply code" is
 * offered only when the server quoted the cart with the code.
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
    const value = offer ? offerValueText(offer) : null
    const expiry = offer ? offerExpiryText(offer.expiresAt) : null
    const eligible = check?.status === 'eligible'

    return (
        <Modal visible={!!offer} transparent animationType="slide" onRequestClose={onClose}>
            <Pressable accessibilityLabel="Close" onPress={onClose} className="flex-1 bg-black/40" />
            {offer && (
                <View className="gap-4 rounded-t-2xl bg-white px-5 pb-8 pt-4">
                    <View className="h-1 w-10 self-center rounded-full bg-[#d1d5db]" />

                    <View className="flex-row items-center gap-3">
                        <View className="h-10 w-10 items-center justify-center rounded-full bg-[#eff6ff]">
                            <TicketPercent size={20} color="#2563eb" />
                        </View>
                        <View className="flex-1">
                            <Text className="font-syne-bold text-base text-[#111827]">{offer.code}</Text>
                            {offer.name ? <Text className="font-syne text-xs text-[#6b7280]">{offer.name}</Text> : null}
                        </View>
                    </View>

                    {offer.description ? (
                        <Text className="font-syne text-[12px] leading-[18px] text-[#374151]">{offer.description}</Text>
                    ) : null}

                    <View className="gap-2 rounded-lg border border-[#e5e7eb] bg-[#f9fafb] p-3">
                        <Text className="font-syne-bold text-xs text-[#111827]">Rules</Text>
                        {value && <Rule text={value} />}
                        {offerRules(offer, currency).map((rule) => (
                            <Rule key={rule} text={rule} />
                        ))}
                        {expiry && <Rule text={expiry} />}
                        <Rule text="One code per order. It is checked again when you pay." />
                        <Rule text="Whether it works for your cart is checked below." />
                    </View>

                    <View className="gap-1">
                        <Text className="font-syne-bold text-xs text-[#111827]">For your cart</Text>
                        <CartAnswer check={check} currency={currency} />
                    </View>

                    {error ? <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#dc2626]">{error}</Text> : null}

                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={onClose}
                            className="h-[44px] flex-1 items-center justify-center rounded border border-[#d1d5db] bg-white"
                        >
                            <Text className="font-syne-bold text-[13px] text-[#111827]">Close</Text>
                        </TouchableOpacity>
                        {eligible && (
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel={`Apply code ${offer.code}`}
                                disabled={applying}
                                onPress={() => onApply(offer.code)}
                                className={`h-[44px] flex-1 items-center justify-center rounded ${applying ? 'bg-[#93c5fd]' : 'bg-[#2563eb]'}`}
                            >
                                {applying ? (
                                    <ActivityIndicator size="small" color="#ffffff" />
                                ) : (
                                    <Text className="font-syne-bold text-[13px] text-white">Apply code</Text>
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            )}
        </Modal>
    )
}

function Rule({ text }: { text: string }) {
    return (
        <View className="flex-row gap-2">
            <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">•</Text>
            <Text className="flex-1 font-syne text-[11px] leading-[16px] text-[#374151]">{text}</Text>
        </View>
    )
}

function CartAnswer({ check, currency }: { check: OfferCheck | undefined; currency: string | undefined }) {
    if (!check || check.status === 'checking') {
        return (
            <View className="flex-row items-center gap-2">
                <ActivityIndicator size="small" color="#2563eb" />
                <Text className="font-syne text-[11px] text-[#6b7280]">Checking with your cart…</Text>
            </View>
        )
    }
    if (check.status === 'eligible') {
        return (
            <View className="flex-row items-start gap-2">
                <CircleCheck size={14} color="#2563eb" />
                <Text className="flex-1 font-syne-semibold text-[11px] leading-[16px] text-[#2563eb]">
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
            <Text className="flex-1 font-syne-semibold text-[11px] leading-[16px] text-[#d97706]">{text}</Text>
        </View>
    )
}
