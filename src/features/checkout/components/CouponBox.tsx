import { TicketPercent, X } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Keyboard, Text, TextInput, TouchableOpacity, View } from 'react-native'

import {
    useApplyCartCoupon,
    useAvailableCoupons,
    useCartCoupon,
    useRemoveCartCoupon,
    useValidateCoupon,
} from '@/features/payments/api/coupons'
import {
    couponErrorMessage,
    couponReasonText,
    isCouponError,
    isCouponRateLimited,
} from '@/features/payments/api/couponErrors'
import { CheckoutQuoteInput } from '@/features/payments/types/payments'
import { GroupedCard, SectionHeading } from './CheckoutParts'

/**
 * "Have a code?" on the cart (`payments-api.md`, Coupons and discounts).
 *
 * Apply checks the code against the basket (`POST /coupons/validate`, one call
 * per brand order until one accepts it, since each brand is its own order), then
 * remembers it on the cart (`PUT /cart/coupon`). The discount itself is never
 * shown from here: each order below shows the server's quote with the code.
 * A stored code that stops working (`GET /cart/coupon` → `valid: false`) stays
 * visible with its reason until the buyer removes or replaces it.
 */
export function CouponBox({ baskets }: { baskets: CheckoutQuoteInput[] }) {
    const cartCoupon = useCartCoupon()
    const available = useAvailableCoupons()
    const validate = useValidateCoupon()
    const apply = useApplyCartCoupon()
    const remove = useRemoveCartCoupon()
    const [text, setText] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [checking, setChecking] = useState(false)

    const stored = cartCoupon.data ?? null
    const busy = checking || apply.isPending || remove.isPending

    const onApply = async () => {
        const code = text.trim()
        if (!code || busy) return
        Keyboard.dismiss()
        setError(null)
        setChecking(true)
        try {
            // The basket decides some rules (minimum, eligible items, market): ask the server.
            let refusal: unknown = null
            let accepted = baskets.length === 0
            for (const basket of baskets) {
                try {
                    await validate.mutateAsync({ ...basket, couponCode: code })
                    accepted = true
                    break
                } catch (err) {
                    // Too many attempts: stop, never loop.
                    if (isCouponRateLimited(err)) throw err
                    // Show the first coupon refusal (the server's reason); any other error only if there is none.
                    if (!refusal || (isCouponError(err) && !isCouponError(refusal))) refusal = err
                }
            }
            if (!accepted) {
                setError(couponErrorMessage(refusal))
                return
            }
            await apply.mutateAsync(code)
            setText('')
        } catch (err) {
            setError(couponErrorMessage(err))
        } finally {
            setChecking(false)
        }
    }

    const onRemove = () => {
        setError(null)
        remove.mutate(undefined, { onError: (err) => setError(couponErrorMessage(err)) })
    }

    const offers = (available.data ?? []).filter((o) => o.code !== stored?.code)
    // Never hide a failed read: a stored code that cannot be loaded must not just vanish.
    const loadError = cartCoupon.isError
        ? `Couldn't load the code saved on your cart. ${couponErrorMessage(cartCoupon.error)}`
        : available.isError
            ? `Couldn't load your offers. ${couponErrorMessage(available.error)}`
            : null

    return (
        <GroupedCard className="gap-3">
            <SectionHeading title="Have a code?" />

            {stored && (
                <View className="gap-2">
                    <View className="flex-row items-center gap-2">
                        <View
                            className={`flex-row items-center gap-[6px] rounded-full border px-3 py-[6px] ${stored.valid ? 'border-[#bfdbfe] bg-[#eff6ff]' : 'border-[#fcd34d] bg-[#fffaed]'}`}
                        >
                            <TicketPercent size={14} color={stored.valid ? '#2563eb' : '#d97706'} />
                            <Text className={`font-syne-bold text-xs ${stored.valid ? 'text-[#2563eb]' : 'text-[#d97706]'}`}>{stored.code}</Text>
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel={`Remove code ${stored.code}`}
                                hitSlop={8}
                                disabled={busy}
                                onPress={onRemove}
                            >
                                {remove.isPending ? <ActivityIndicator size="small" color="#6b7280" /> : <X size={14} color="#6b7280" />}
                            </TouchableOpacity>
                        </View>
                    </View>
                    {stored.valid ? (
                        <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                            Applied. The discount is worked out for each order below and checked again when you pay.
                        </Text>
                    ) : (
                        <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#d97706]">
                            {`${couponReasonText(stored.reason)} It is not being used. Remove it or enter another code.`}
                        </Text>
                    )}
                </View>
            )}

            <View className="flex-row items-center gap-2">
                <TextInput
                    value={text}
                    onChangeText={(v) => {
                        setText(v)
                        if (error) setError(null)
                    }}
                    placeholder={stored ? 'Enter another code' : 'Enter code'}
                    placeholderTextColor="#9ca3af"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={64}
                    returnKeyType="done"
                    onSubmitEditing={onApply}
                    editable={!busy}
                    accessibilityLabel="Coupon code"
                    className="h-[42px] flex-1 rounded border border-[#d1d5db] bg-white px-3 font-syne text-[13px] text-[#111827]"
                />
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !text.trim() || busy }}
                    disabled={!text.trim() || busy}
                    onPress={onApply}
                    className={`h-[42px] min-w-[76px] items-center justify-center rounded px-4 ${!text.trim() || busy ? 'bg-[#93c5fd]' : 'bg-[#2563eb]'}`}
                >
                    {checking || apply.isPending ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                        <Text className="font-syne-bold text-[13px] text-white">Apply</Text>
                    )}
                </TouchableOpacity>
            </View>

            {error && <Text className="font-syne-semibold text-[11px] leading-[16px] text-[#dc2626]">{error}</Text>}
            {loadError && (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => {
                        if (cartCoupon.isError) void cartCoupon.refetch()
                        if (available.isError) void available.refetch()
                    }}
                >
                    <Text className="font-syne text-[11px] leading-[16px] text-[#dc2626]">{`${loadError} Tap to retry.`}</Text>
                </TouchableOpacity>
            )}

            {offers.length > 0 && (
                <View className="gap-2">
                    <Text className="font-syne-bold text-[11px] text-[#111827]">Your offers</Text>
                    <View className="flex-row flex-wrap gap-2">
                        {offers.map((offer) => (
                            <TouchableOpacity
                                key={offer.code}
                                accessibilityRole="button"
                                accessibilityLabel={`Use code ${offer.code}`}
                                onPress={() => {
                                    setText(offer.code)
                                    setError(null)
                                }}
                                className="rounded-full border border-dashed border-[#93c5fd] bg-[#eff6ff] px-3 py-[6px]"
                            >
                                <Text className="font-syne-bold text-[11px] text-[#2563eb]">{offer.code}</Text>
                                {offer.name ? <Text className="font-syne text-[10px] text-[#6b7280]">{offer.name}</Text> : null}
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            )}
        </GroupedCard>
    )
}
