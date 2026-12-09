import { ChevronRight, TicketPercent, X } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Keyboard, Text, TextInput, TouchableOpacity, View } from 'react-native'

import {
    useApplyCartCoupon,
    useAvailableCoupons,
    useCartCoupon,
    useMarketCoupons,
    useRemoveCartCoupon,
    useValidateCoupon,
} from '@/features/payments/api/coupons'
import {
    couponErrorMessage,
    couponReasonText,
    isCouponError,
    isCouponRateLimited,
} from '@/features/payments/api/couponErrors'
import { useActiveMarket } from '@/features/market/hooks/useActiveMarket'
import { CheckoutQuoteInput, CouponOffer } from '@/features/payments/types/payments'
import { OfferCheck, useOfferEligibility } from '../hooks/useOfferEligibility'
import { offerValueText } from '../utils/offers'
import { GroupedCard, SectionHeading } from './CheckoutParts'
import { OfferRulesSheet } from './OfferRulesSheet'

/**
 * "Have a code?" on the cart (`payments-api.md`, Coupons and discounts).
 *
 * Apply checks the code against the basket (`POST /coupons/validate`, one call
 * per brand order until one accepts it, since each brand is its own order), then
 * remembers it on the cart (`PUT /cart/coupon`). The discount itself is never
 * shown from here: each order below shows the server's quote with the code.
 * A stored code that stops working (`GET /cart/coupon` → `valid: false`) stays
 * visible with its reason until the buyer removes or replaces it.
 *
 * "Available coupons" lists the codes for the buyer's region
 * (`GET /coupons?marketId=`: public ones plus their own) and any other code
 * assigned to them (`GET /coupons/available`). Each is checked against the cart
 * by the server; only an eligible one can be applied, from its rules popup.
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
    const [openOffer, setOpenOffer] = useState<CouponOffer | null>(null)
    const { market } = useActiveMarket()
    const regionCoupons = useMarketCoupons(market?.id)

    const stored = cartCoupon.data ?? null
    const busy = checking || apply.isPending || remove.isPending

    const onApply = () => applyCode(text.trim())

    /** Typed or picked from "Your offers": the same server checks either way. */
    const applyCode = async (code: string) => {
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
            setOpenOffer(null)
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

    // The region's list first (it carries the rules), then any other code assigned to the buyer; never the same code twice.
    const offers: CouponOffer[] = [...(regionCoupons.data ?? []), ...(available.data ?? [])]
        .filter((o, i, all) => all.findIndex((x) => x.code === o.code) === i)
        .filter((o) => o.code !== stored?.code)
    // The server's answer per offer for this cart; only an eligible one can be applied.
    const checks = useOfferEligibility(offers, baskets)
    // Never hide a failed read: a stored code that cannot be loaded must not just vanish.
    const loadError = cartCoupon.isError
        ? `Couldn't load the code saved on your cart. ${couponErrorMessage(cartCoupon.error)}`
        : regionCoupons.isError
            ? `Couldn't load the coupons for your region. ${couponErrorMessage(regionCoupons.error)}`
            : available.isError
                ? `Couldn't load your offers. ${couponErrorMessage(available.error)}`
                : null
    const listLoaded = available.isSuccess && (regionCoupons.isSuccess || !market?.id)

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
                        if (regionCoupons.isError) void regionCoupons.refetch()
                        if (available.isError) void available.refetch()
                    }}
                >
                    <Text className="font-syne text-[11px] leading-[16px] text-[#dc2626]">{`${loadError} Tap to retry.`}</Text>
                </TouchableOpacity>
            )}

            {offers.length > 0 && (
                <View className="gap-2">
                    <Text className="font-syne-bold text-[11px] text-[#111827]">Available coupons</Text>
                    {offers.map((offer) => (
                        <OfferRow
                            key={offer.code}
                            offer={offer}
                            check={checks[offer.code]}
                            onPress={() => {
                                setError(null)
                                setOpenOffer(offer)
                            }}
                        />
                    ))}
                    <Text className="font-syne text-[10px] leading-[14px] text-[#9ca3af]">Tap a coupon to see its rules.</Text>
                </View>
            )}

            {/* Loaded and empty: say so, so the section never looks broken. */}
            {listLoaded && offers.length === 0 && !stored && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#9ca3af]">No coupons available in your region right now.</Text>
            )}

            <OfferRulesSheet
                offer={openOffer}
                check={openOffer ? checks[openOffer.code] : undefined}
                currency={market?.currency}
                applying={checking || apply.isPending}
                onApply={(code) => void applyCode(code)}
                // A refusal from Apply shows inside the popup, not hidden behind it.
                error={error}
                onClose={() => setOpenOffer(null)}
            />
        </GroupedCard>
    )
}

/**
 * One of the buyer's offers. Eligible (the server quoted the cart with it) reads
 * blue; anything else is shown greyed with "Not for this cart", never hidden.
 * Tapping either opens its rules; only the popup of an eligible one can apply it.
 */
function OfferRow({ offer, check, onPress }: { offer: CouponOffer; check: OfferCheck | undefined; onPress: () => void }) {
    const eligible = check?.status === 'eligible'
    const value = offerValueText(offer)
    const status = !check || check.status === 'checking' ? null : eligible ? 'Eligible' : check.status === 'ineligible' ? 'Not for this cart' : 'Tap to see'
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Offer ${offer.code}${status ? `, ${status}` : ''}. Show rules`}
            onPress={onPress}
            className={`flex-row items-center gap-3 rounded-lg border border-dashed px-3 py-[10px] ${eligible ? 'border-[#93c5fd] bg-[#eff6ff]' : 'border-[#e5e7eb] bg-[#f9fafb]'}`}
        >
            <TicketPercent size={18} color={eligible ? '#2563eb' : '#9ca3af'} />
            <View className="flex-1">
                <View className="flex-row items-center gap-2">
                    <Text className={`font-syne-bold text-xs ${eligible ? 'text-[#2563eb]' : 'text-[#6b7280]'}`}>{offer.code}</Text>
                    {offer.assignedToYou ? (
                        <Text className="rounded-full bg-[#dbeafe] px-2 py-[1px] font-syne-bold text-[9px] text-[#2563eb]">FOR YOU</Text>
                    ) : null}
                </View>
                {offer.name || value ? (
                    <Text className="font-syne text-[10px] text-[#6b7280]" numberOfLines={1}>
                        {[offer.name, value].filter(Boolean).join(' · ')}
                    </Text>
                ) : null}
            </View>
            {status ? (
                <Text className={`font-syne-semibold text-[10px] ${eligible ? 'text-[#2563eb]' : 'text-[#9ca3af]'}`}>{status}</Text>
            ) : (
                <ActivityIndicator size="small" color="#93c5fd" />
            )}
            <ChevronRight size={14} color="#9ca3af" />
        </TouchableOpacity>
    )
}
