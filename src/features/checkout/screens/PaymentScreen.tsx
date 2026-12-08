import { router } from 'expo-router'
import { CreditCard, ShieldCheck } from 'lucide-react-native'
import React from 'react'
import { Text, View } from 'react-native'

import {
    AmountRow,
    CheckoutProgress,
    CheckoutShell,
    Divider,
    GroupedCard,
    NothingToCheckout,
    PageIntro,
    PrimaryAction,
    SectionHeading,
    TotalRow,
} from '../components/CheckoutParts'
import { BasketItems } from '../components/BasketItems'
import { Radio } from '../components/Radio'
import { useCheckoutItems } from '../hooks/useCheckoutItem'
import { formatMoney } from '../utils/money'
import { discountLabel, hasAmount } from '../utils/quote'
import { useCheckoutPlan } from '../hooks/useCheckoutQuote'

/**
 * 04 · Payment method (Figma). Payment is taken by Stripe's payment sheet, which
 * shows the card form and any wallets the device supports on the next step, so
 * there is nothing to pick or store here.
 */
export default function PaymentScreen() {
    const { items, isLoading, isError, notForSale, refetch } = useCheckoutItems()
    const { basket } = useCheckoutPlan()

    if (items.length === 0) {
        return (
            <CheckoutShell>
                <PageIntro title="Payment" />
                <NothingToCheckout loading={isLoading} error={isError} notForSale={notForSale} onRetry={refetch} />
            </CheckoutShell>
        )
    }

    return (
        <CheckoutShell
            footer={
                <>
                    <Text className="w-full pb-1 font-syne text-[11px] text-[#6b7280]">
                        {"You'll review your order before making a payment."}
                    </Text>
                    <View className="w-full">
                        {/* The server's discount (code or automatic offer), never computed here. */}
                        {basket && hasAmount(basket.totals.discountAmount) && (
                            <AmountRow label={discountLabel(basket.discount)} value={`− ${formatMoney(basket.totals.discountAmount, basket.currency)}`} />
                        )}
                        {basket && <TotalRow label={`Order total · ${basket.currency}`} value={formatMoney(basket.totals.totalAmount, basket.currency)} />}
                    </View>
                    <PrimaryAction label="Continue to review" onPress={() => router.push('/checkout/review' as never)} />
                </>
            }
        >
            <CheckoutProgress stage={2} />
            <PageIntro title="Payment" subtitle="Choose how you'd like to pay." />
            <BasketItems items={items} basket={basket} />

            <View className="gap-[10px]">
                <SectionHeading title="Payment method" />
                <GroupedCard selected className="gap-[14px]">
                    <View className="flex-row items-center gap-[10px]">
                        <Radio selected />
                        <CreditCard size={18} color="#2563eb" />
                        <Text className="font-syne-bold text-[13px] text-[#111827]">Card</Text>
                    </View>
                    <Divider />
                    <View className="flex-row items-start gap-[10px] pl-7">
                        <ShieldCheck size={16} color="#2563eb" />
                        <Text className="flex-1 font-syne text-[11px] leading-[16px] text-[#6b7280]">
                            You pay securely with Stripe, once for the whole order. Card details are entered on the next step and never touch HitBox.
                        </Text>
                    </View>
                </GroupedCard>
            </View>
        </CheckoutShell>
    )
}
