import { useAuth } from '@clerk/clerk-expo'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ChevronRight, Gift, LockOpen } from 'lucide-react-native'
import React from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'

import ForbiddenNote from '@/features/auth/components/ForbiddenNote'
import { describeApiError } from '@/lib/api-errors'
import { useRewards } from '../api/getRewards'
import RewardPageShell, { DisplayTitle } from '../components/RewardPageShell'
import { useRememberUnlocked } from '../hooks/useRewardMemory'
import { RewardSummary } from '../types/reward'
import { describeCounts, formatUnlockedRelative } from '../utils/format'

const HEADLINE = 'Your collection.\nYour inner circle.'

/**
 * My Rewards (Figma 05) — every reward I can open now, newest unlock first, as
 * `GET /api/v1/rewards` returns them (no pagination). Paused, removed and
 * lost rewards are left out by the server, hence "Only unlocked rewards appear
 * here."
 */
export default function RewardsScreen() {
    const { isLoaded, isSignedIn } = useAuth()
    const rewards = useRewards()
    const items = rewards.data ?? []
    // So that losing one later reads "No longer unlocked" on its collection.
    useRememberUnlocked(items.map((r) => r.id))

    if (isLoaded && !isSignedIn) {
        return (
            <RewardPageShell title="My Rewards">
                <DisplayTitle>{HEADLINE}</DisplayTitle>
                <Text className="font-syne text-[13px] leading-5 text-[#6b7280]">Sign in to see your rewards.</Text>
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => router.push('/(auth)/register' as never)}
                    className="self-start rounded-[30px] bg-[#111827] px-6 py-3"
                >
                    <Text className="font-syne-bold text-[13px] text-white">Sign in</Text>
                </TouchableOpacity>
            </RewardPageShell>
        )
    }

    const loading = rewards.isLoading || !isLoaded
    const ready = !loading && !rewards.isError

    return (
        <RewardPageShell title="My Rewards">
            <View className="gap-4">
                <DisplayTitle>{HEADLINE}</DisplayTitle>
                {ready && items.length > 0 && (
                    <View className="flex-row items-center justify-between">
                        <Text className="font-syne text-[13px] text-[#6b7280]">
                            {items.length} {items.length === 1 ? 'reward' : 'rewards'} unlocked
                        </Text>
                        <Text className="font-syne-semibold text-[11px] text-[#2563eb]">Newest first</Text>
                    </View>
                )}
            </View>

            {loading && (
                <View className="mt-12 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            )}

            {rewards.isError && !loading && (
                <View className="mt-8 items-center gap-3 px-6">
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                        {describeApiError(rewards.error, "Couldn't load your rewards.")}
                    </Text>
                    <ForbiddenNote error={rewards.error} />
                    <TouchableOpacity onPress={() => rewards.refetch()} className="rounded-[30px] bg-[#111827] px-5 py-2">
                        <Text className="font-syne-bold text-[13px] text-white">Retry</Text>
                    </TouchableOpacity>
                </View>
            )}

            {ready && items.length === 0 && (
                <View className="mt-8 items-center gap-3 px-6">
                    <Gift size={36} color="#9ca3af" />
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                        No rewards yet. Claim every drop of a collection to unlock its exclusive content.
                    </Text>
                </View>
            )}

            {ready && items.length > 0 && (
                <>
                    <View className="gap-4">
                        {items.map((reward) => (
                            <RewardCard key={reward.id} reward={reward} />
                        ))}
                    </View>
                    <Text className="font-syne text-[11px] text-[#6b7280]">Only unlocked rewards appear here.</Text>
                </>
            )}
        </RewardPageShell>
    )
}

/** One unlocked reward (Figma "Unlocked reward · …"): cover on the left, what it is on the right. */
function RewardCard({ reward }: { reward: RewardSummary }) {
    const counts = describeCounts(reward.itemCounts) || `${reward.itemTotal} items`
    const when = formatUnlockedRelative(reward.unlockedAt)
    const cover = reward.collection.heroImageUrl

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Open ${reward.name}, ${counts}`}
            activeOpacity={0.85}
            onPress={() => router.push({ pathname: '/rewards/[rewardId]', params: { rewardId: reward.id } } as never)}
            className="min-h-[150px] flex-row overflow-hidden rounded-[4px] bg-[#f1f5fb]"
        >
            {cover ? (
                <Image source={{ uri: cover }} accessibilityIgnoresInvertColors style={{ width: 112 }} contentFit="cover" />
            ) : (
                <View className="w-[112px] items-center justify-center bg-[#e0e7f1]">
                    <Gift size={26} color="#2563eb" />
                </View>
            )}

            <View className="flex-1 justify-between gap-3 p-4">
                <View className="gap-1">
                    <Text numberOfLines={1} className="font-syne-bold text-[10px] tracking-[0.8px] text-[#2563eb]">
                        {reward.collection.artist.name.toUpperCase()}
                    </Text>
                    <Text numberOfLines={2} className="font-syne-bold text-[16px] leading-[21px] text-[#111827]">
                        {reward.name}
                    </Text>
                    <Text numberOfLines={2} className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                        {counts}
                    </Text>
                </View>

                {!!when && (
                    <View className="flex-row items-center gap-1.5">
                        <LockOpen size={12} color="#6b7280" />
                        <Text className="font-syne text-[11px] text-[#6b7280]">Unlocked {when}</Text>
                    </View>
                )}

                <View className="flex-row items-center justify-between">
                    <Text className="font-syne-bold text-[12px] text-[#2563eb]">Open reward</Text>
                    <ChevronRight size={16} color="#2563eb" />
                </View>
            </View>
        </TouchableOpacity>
    )
}
