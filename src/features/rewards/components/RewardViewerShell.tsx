import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { X } from 'lucide-react-native'
import React from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

/** The dark viewer palette (Figma 09 / 10 / 12). */
export const VIEWER = {
    bg: '#0b1020',
    panel: '#151b2e',
    lime: '#c8f330',
    muted: '#94a3b8',
} as const

/**
 * The frame of the dark, full-screen viewers (Figma 09 GIF viewer, 10 Poster
 * viewer): a close cross and the item's name, then a scrolling body. Close goes
 * back to wherever the viewer was opened from.
 */
export default function RewardViewerShell({ title, children }: { title: string; children: React.ReactNode }) {
    const isFocused = useIsFocused()
    return (
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} className="flex-1" style={{ backgroundColor: VIEWER.bg }}>
            {isFocused && <StatusBar style="light" />}

            <View className="h-14 flex-row items-center gap-3 px-5">
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={12}
                    onPress={() => (router.canGoBack() ? router.back() : router.replace('/rewards' as never))}
                    className="size-[22px] items-center justify-center"
                >
                    <X size={20} color="#fff" />
                </TouchableOpacity>
                <Text accessibilityRole="header" numberOfLines={1} className="flex-1 font-syne-semibold text-[15px] text-white">
                    {title}
                </Text>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}
            >
                {children}
            </ScrollView>
        </SafeAreaView>
    )
}

/** The lime capitals above a dark viewer's content ("AYAN / TOUR ARCHIVE"). */
export function ViewerOverline({ children }: { children: React.ReactNode }) {
    return (
        <Text numberOfLines={1} className="font-syne-bold text-[10px] tracking-[0.8px]" style={{ color: VIEWER.lime }}>
            {children}
        </Text>
    )
}

/** "4 of 20 items" — where this item sits in the reward. */
export function ItemPosition({ index, total, dark }: { index: number; total: number; dark?: boolean }) {
    return (
        <Text className="font-syne text-[11px]" style={{ color: dark ? VIEWER.muted : '#6b7280' }}>
            {index + 1} of {total} {total === 1 ? 'item' : 'items'}
        </Text>
    )
}
