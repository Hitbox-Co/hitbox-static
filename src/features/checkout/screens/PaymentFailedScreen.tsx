import { router, useLocalSearchParams } from 'expo-router'
import { CircleAlert } from 'lucide-react-native'
import React from 'react'
import { Text, View } from 'react-native'

import {
    CheckoutShell,
    Divider,
    GroupedCard,
    NothingToCheckout,
    PageIntro,
    PrimaryAction,
    SecondaryLink,
    SectionHeading,
    TotalRow,
} from '../components/CheckoutParts'
import { BasketItems } from '../components/BasketItems'
import { useCheckoutItems } from '../hooks/useCheckoutItem'
import { formatMoney } from '../utils/money'
import { useCheckoutPlan } from '../hooks/useCheckoutQuote'

/**
 * 06 · Payment unsuccessful — the recovery state. Stripe reported the payment
 * failed (`message` is its reason). A declined card cancels the order, so "Try
 * again" starts a fresh checkout; if the order is still held the server simply
 * returns it, so retrying never double-charges.
 */
export default function PaymentFailedScreen() {
    const { message } = useLocalSearchParams<{ orderId?: string; message?: string }>()
    const { items, isLoading, isError, notForSale, refetch } = useCheckoutItems()
    const { basket } = useCheckoutPlan()

    if (items.length === 0) {
        return (
            <CheckoutShell>
                <PageIntro title="Payment unsuccessful" />
                <NothingToCheckout loading={isLoading} error={isError} notForSale={notForSale} onRetry={refetch} />
            </CheckoutShell>
        )
    }

    return (
        <CheckoutShell
            footer={
                <>
                    <PrimaryAction
                        label={basket ? `Try again · ${formatMoney(basket.totals.totalAmount, basket.currency)}` : 'Try again'}
                        onPress={() => router.replace('/checkout/review' as never)}
                    />
                    <SecondaryLink label="View my orders" onPress={() => router.replace('/orders' as never)} />
                </>
            }
        >
            <PageIntro title="Payment unsuccessful" />

            <View className="gap-2 rounded border border-[#fecaca] bg-[#fef2f2] p-[14px]">
                <View className="flex-row items-center gap-2">
                    <CircleAlert size={18} color="#dc2626" />
                    <Text className="font-syne-bold text-[13px] text-[#dc2626]">{"Payment wasn't completed"}</Text>
                </View>
                <Text className="font-syne text-xs leading-[18px] text-[#6b7280]">
                    {message || 'Your order is not confirmed yet. Try again, or use a different card.'}
                </Text>
            </View>

            <GroupedCard className="gap-[14px]">
                <SectionHeading title="Your checkout" />
                <BasketItems items={items} basket={basket} />
                <Divider />
                {basket && <TotalRow label={`Amount to pay · ${basket.currency}`} value={formatMoney(basket.totals.totalAmount, basket.currency)} />}
            </GroupedCard>

            <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                If the problem continues, contact your card issuer or use another payment method.
            </Text>
        </CheckoutShell>
    )
}
