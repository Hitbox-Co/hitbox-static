import { router } from 'expo-router'
import { TicketPercent } from 'lucide-react-native'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

import { couponErrorMessage } from '@/features/payments/api/couponErrors'

/**
 * The server refused the coupon for this checkout (at quote time, or at Pay when
 * someone took the last use). The code is never dropped silently: this says why,
 * in the server's words, and the buyer chooses to go on without it (the basket
 * is quoted again, without the code) or to go back and change it in the cart.
 */
export function CouponNotice({
    code,
    error,
    onContinueWithout,
}: {
    code: string
    error: unknown
    onContinueWithout: () => void
}) {
    return (
        <View className="gap-3 rounded border border-[#fcd34d] bg-[#fffaed] p-3">
            <View className="flex-row items-start gap-2">
                <TicketPercent size={16} color="#d97706" />
                <Text className="flex-1 font-syne-semibold text-xs leading-[17px] text-[#d97706]">
                    {`Code ${code}: ${couponErrorMessage(error)}`}
                </Text>
            </View>
            <View className="flex-row flex-wrap items-center gap-4">
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={onContinueWithout}>
                    <Text className="font-syne-bold text-xs text-[#2563eb]">Continue without the code</Text>
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => router.push('/cart' as never)}>
                    <Text className="font-syne-bold text-xs text-[#2563eb]">Change code in cart</Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}
