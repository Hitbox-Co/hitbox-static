import { useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ChevronLeft } from 'lucide-react-native'
import React from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { goBackOrDiscover } from '@/features/checkout/components/CheckoutParts'

/**
 * The frame of the exclusive-content screens (Figma "Page navigation"): a back
 * chevron and the page's name, a hairline under them, then a scrolling body
 * with a 20px gutter. Children that should run edge to edge (the video player)
 * take `marginHorizontal: -20`.
 */
export default function RewardPageShell({
    title,
    children,
    onBack = goBackOrDiscover,
}: {
    title: string
    children: React.ReactNode
    onBack?: () => void
}) {
    const isFocused = useIsFocused()
    return (
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} className="flex-1 bg-white">
            {isFocused && <StatusBar style="dark" />}

            <View className="h-14 flex-row items-center gap-3 px-5">
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Back"
                    hitSlop={12}
                    onPress={onBack}
                    className="size-[22px] items-center justify-center"
                >
                    <ChevronLeft size={22} color="#111827" />
                </TouchableOpacity>
                <Text
                    accessibilityRole="header"
                    numberOfLines={1}
                    className="flex-1 font-syne-semibold text-[15px] text-[#111827]"
                >
                    {title}
                </Text>
            </View>
            <View className="mx-5 h-px bg-[#e5e7eb]" />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}
            >
                {children}
            </ScrollView>
        </SafeAreaView>
    )
}

/** The small blue capitals above a title ("AYAN / SEASON ONE"). */
export function Overline({ children }: { children: React.ReactNode }) {
    return (
        <Text numberOfLines={1} className="font-syne-bold text-[10px] tracking-[0.8px] text-[#2563eb]">
            {children}
        </Text>
    )
}

/** The display headline (Orbitron) the exclusive-content pages open with. */
export function DisplayTitle({ children, size = 24 }: { children: React.ReactNode; size?: number }) {
    return (
        <Text
            accessibilityRole="header"
            className="font-orbitron text-[#111827]"
            style={{ fontSize: size, lineHeight: Math.round(size * 1.25) }}
        >
            {children}
        </Text>
    )
}
