import { router } from 'expo-router'
import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native'

import { formatRewardPoints } from '@/features/products/utils/format'
import NoPriceMarketSheet from '@/features/market/components/NoPriceMarketSheet'
import { getMarketState } from '@/features/market/store/marketStore'
import ChangeRegionButton from '@/features/market/components/ChangeRegionButton'
import { apiErrorCode } from '@/lib/api-errors'
import { marketIdsFromNoPrice } from '@/features/market/utils/format'
import { ApiRequestError } from '@/lib/api'
import { paymentErrorMessage } from '@/features/payments/api/errors'
import { isCouponError } from '@/features/payments/api/couponErrors'
import {
    CheckoutProgress,
    CheckoutShell,
    Divider,
    GroupedCard,
    NothingToCheckout,
    PageIntro,
    PrimaryAction,
    RewardsBox,
    SectionHeading,
} from '../components/CheckoutParts'
import { AddressLines } from '../components/AddressLines'
import { BasketItems } from '../components/BasketItems'
import { CouponNotice } from '../components/CouponNotice'
import { QuoteSummary } from '../components/QuoteSummary'
import { useCheckoutItems } from '../hooks/useCheckoutItem'
import { useCheckoutPlan } from '../hooks/useCheckoutQuote'
import { usePayBasket } from '../hooks/usePayBasket'
import { formatMoney } from '../utils/money'
import { paymentSummary } from '../utils/paymentSummary'

/** Errors after which the basket itself must change: offer the way back to the cart. */
const BACK_TO_CART = new Set(['PAYMENTS_MULTI_ITEM_DISABLED', 'ORDERS_MIXED_ORGANIZATIONS', 'ORDERS_OUT_OF_STOCK', 'ORDERS_NOT_PURCHASABLE'])

/**
 * 05 · Review & Pay (Figma). "Pay" places ONE order for the whole basket
 * (`POST /checkout`, which holds every unit for 15 min), shows Stripe's payment
 * sheet once for the order total, then hands over to the confirmation screen,
 * which waits for the server to mark the order PAID.
 */
export default function ReviewScreen() {
    const { lines, items, isLoading, isError, notForSale, refetch, nameOf } = useCheckoutItems()
    const { address, quote, basket, quoteLoading, quoteError, refetchQuote, couponCode, couponRejected, dropCoupon } = useCheckoutPlan()
    // POST /checkout refused the code (e.g. its last use went to someone else): shown until the buyer decides.
    const [couponFailure, setCouponFailure] = useState<{ code: string; error: unknown } | null>(null)
    const [paying, setPaying] = useState(false)
    const payBasket = usePayBasket()
    // ORDERS_NO_PRICE: the drop is sold in several markets and none fit — the sheet offers `details.marketIds`.
    const [noPriceError, setNoPriceError] = useState<unknown>(null)
    // ORDERS_NO_PRICE with no market list: not sold in this region — say so (naming the item) and offer Change region.
    const [regionBlocked, setRegionBlocked] = useState<string | null>(null)
    const [retryMarketId, setRetryMarketId] = useState<string | null>(null)
    const payRef = useRef<() => void>(() => {})

    useEffect(() => setRegionBlocked(null), [quote?.marketId])
    // A new code (or none) is a new decision: clear the old refusal.
    useEffect(() => setCouponFailure(null), [couponCode])

    // After the buyer picks a market, retry once the quote has moved to it.
    useEffect(() => {
        if (retryMarketId && quote?.marketId === retryMarketId && !paying) {
            setRetryMarketId(null)
            payRef.current()
        }
    }, [retryMarketId, quote?.marketId, paying])

    if (items.length === 0) {
        return (
            <CheckoutShell>
                <PageIntro title="Review & Pay" />
                <NothingToCheckout loading={isLoading} error={isError} notForSale={notForSale} onRetry={refetch} />
            </CheckoutShell>
        )
    }

    const payment = paymentSummary()
    const pointsTotal = items.reduce((sum, i) => sum + (i.rewardPoints ?? 0) * i.quantity, 0)
    const points = items.some((i) => i.rewardPoints != null) ? formatRewardPoints(pointsTotal) : null
    const unitCount = lines.reduce((n, l) => n + l.quantity, 0)

    // `quote` keeps the last good answer when a re-quote fails: never pay against that.
    const ready = !!quote && !!address && quote.availability === 'IN_STOCK' && !quoteError

    const onPay = async () => {
        if (paying || !quote || !address) return
        setPaying(true)
        try {
            // The same code as the quote on screen; the server re-checks it and the charge is the order's `amount`.
            const outcome = await payBasket({ lines, marketId: quote.marketId, addressId: address.id, couponCode })
            if (outcome.kind === 'paid') {
                router.replace({ pathname: '/checkout/confirmed', params: { orderId: outcome.orderId } } as never)
            } else if (outcome.kind === 'failed') {
                router.replace({
                    pathname: '/checkout/failed',
                    params: { orderId: outcome.orderId, message: outcome.message },
                } as never)
            } else {
                // Closed the sheet: the order stays unpaid and every unit is held for ~15 minutes.
                Alert.alert(
                    'Payment not completed',
                    `Your ${unitCount === 1 ? 'item is' : 'items are'} held for a few minutes. Tap Pay to finish, or complete it from My orders.`,
                    [
                        { text: 'Stay here' },
                        { text: 'My orders', onPress: () => router.replace('/orders' as never) },
                    ],
                )
            }
        } catch (err) {
            const code = apiErrorCode(err)
            if (couponCode && isCouponError(err)) {
                // Nothing was placed. Stay here, say why, and let the buyer go on without the code.
                setCouponFailure({ code: couponCode, error: err })
                refetchQuote()
                return
            }
            if (marketIdsFromNoPrice(err)) {
                setNoPriceError(err)
                return
            }
            if (code === 'ORDERS_NO_PRICE') {
                setRegionBlocked(paymentErrorMessage(err, nameOf))
                return
            }
            if (code && BACK_TO_CART.has(code)) {
                Alert.alert("Couldn't start payment", paymentErrorMessage(err, nameOf), [
                    { text: 'OK', style: 'cancel' },
                    { text: 'Back to cart', onPress: () => router.replace('/cart' as never) },
                ])
                refetchQuote()
                return
            }
            // A 5xx here is a backend fault (the quote above worked): log what it said so it can be found in the server logs.
            if (err instanceof ApiRequestError) console.warn('[checkout] failed', err.status, err.error.code, err.error.message)
            const detail = err instanceof ApiRequestError && err.status >= 500 ? `\n\n(${err.status} ${err.error.code})` : ''
            Alert.alert("Couldn't start payment", paymentErrorMessage(err, nameOf) + detail)
        } finally {
            setPaying(false)
        }
    }

    payRef.current = onPay

    return (
        <CheckoutShell
            footer={
                <>
                    <Text className="w-full pb-1 text-center font-syne text-[10px] text-[#6b7280]">
                        {"By paying, you agree to HitBox's Terms of service."}
                    </Text>
                    <PrimaryAction
                        label={paying ? 'Starting payment…' : basket ? `Pay ${formatMoney(basket.totals.totalAmount, basket.currency)}` : 'Pay'}
                        onPress={onPay}
                        // After a refusal at Pay the buyer may also simply try again (a held use can come back).
                        disabled={paying || !ready || !!regionBlocked}
                    />
                </>
            }
        >
            <CheckoutProgress stage={3} />
            <PageIntro title="Review & Pay" />

            <View className="gap-[10px]">
                <SectionHeading
                    title={items.length === 1 ? 'Your drop' : `Your drops · ${unitCount} items`}
                    action="Edit"
                    onAction={() => router.push('/cart' as never)}
                />
                <BasketItems items={items} basket={basket} />
            </View>

            <GroupedCard className="gap-4">
                <View className="gap-[10px]">
                    <SectionHeading title="Delivery" action="Edit" onAction={() => router.push('/checkout/delivery' as never)} />
                    <View className="flex-row">
                        {address ? <AddressLines address={address} /> : <Text className="font-syne text-xs text-[#dc2626]">Add a delivery address to continue.</Text>}
                    </View>
                    <Text className="font-syne text-[11px] text-[#6b7280]">Standard delivery · Billed to this address.</Text>
                </View>
                <Divider />
                <View className="gap-[10px]">
                    <SectionHeading title="Payment" action="Change" onAction={() => router.push('/checkout/payment' as never)} />
                    <View className="flex-row items-center gap-3">
                        <payment.Icon size={18} color="#2563eb" />
                        <View className="gap-[2px]">
                            <Text className="font-syne-bold text-xs text-[#111827]">{payment.title}</Text>
                            {payment.sub && <Text className="font-syne text-[11px] text-[#6b7280]">{payment.sub}</Text>}
                        </View>
                    </View>
                </View>
            </GroupedCard>

            {quoteLoading && <ActivityIndicator color="#2563eb" />}
            {couponFailure && !couponRejected && (
                <CouponNotice code={couponFailure.code} error={couponFailure.error} onContinueWithout={dropCoupon} />
            )}
            {couponRejected && couponCode ? (
                <CouponNotice code={couponCode} error={quoteError} onContinueWithout={dropCoupon} />
            ) : quoteError ? (
                <View className="items-start gap-2">
                    <Text className="font-syne text-xs text-[#dc2626]">{paymentErrorMessage(quoteError, nameOf)}</Text>
                    <TouchableOpacity onPress={() => refetchQuote()}>
                        <Text className="font-syne-bold text-xs text-[#2563eb]">Try again</Text>
                    </TouchableOpacity>
                    {apiErrorCode(quoteError) && BACK_TO_CART.has(apiErrorCode(quoteError)!) && (
                        <TouchableOpacity onPress={() => router.replace('/cart' as never)}>
                            <Text className="font-syne-bold text-xs text-[#2563eb]">Back to cart</Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : quote ? (
                <QuoteSummary quote={quote} nameOf={nameOf} />
            ) : null}

            {regionBlocked && (
                <View className="items-start gap-3 rounded border border-[#fcd34d] bg-[#fffaed] p-3">
                    <Text className="font-syne-semibold text-xs text-[#d97706]">{regionBlocked}</Text>
                    <ChangeRegionButton />
                </View>
            )}
            <NoPriceMarketSheet error={noPriceError} onChosen={() => { setRetryMarketId(getMarketState().marketId); setNoPriceError(null) }} />

            {points && <RewardsBox title={`${points} pending with this purchase`} caption="Awarded after successful payment." />}
        </CheckoutShell>
    )
}
