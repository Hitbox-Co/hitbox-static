import { useAuth } from '@clerk/clerk-expo'
import { Image } from 'expo-image'
import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ChevronRight, X } from 'lucide-react-native'
import { MotiView } from 'moti'
import React, { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useCollectionProgress } from '@/features/collections/api/getCollectionProgress'
import { useRewards } from '../api/getRewards'
import { VIEWER } from '../components/RewardViewerShell'
import UnlockBadge from '../components/UnlockBadge'
import { rewardMemory } from '../store/rewardMemory'
import { describeCounts } from '../utils/format'

/**
 * First unlock (Figma 12) — the moment a set completes: "The set is
 * complete.", the lock springing open over the collection's cover, then
 * "Unlocked!" and a way straight in. Shown once per reward (`rewardMemory`);
 * opened by `useCelebrateNewUnlock` after the claim that completed the set.
 *
 * Reads the reward from `GET /rewards` (the list), not `GET /rewards/:id` —
 * opening the reward counts as a view in the artist's stats, and this screen
 * is not that yet.
 */
export default function RewardUnlockedScreen({ rewardId }: { rewardId?: string }) {
    const isFocused = useIsFocused()
    const { userId } = useAuth()
    const rewards = useRewards()
    const reward = rewards.data?.find((r) => r.id === rewardId) ?? null
    const set = useCollectionProgress(reward?.collection.id).data
    const [revealed, setRevealed] = useState(false)

    useEffect(() => {
        if (rewardId) rewardMemory(userId).markCelebrated(rewardId)
    }, [rewardId, userId])

    const close = () => (router.canGoBack() ? router.back() : router.replace('/rewards' as never))
    const drops = set?.progress?.total ?? set?.drops.length ?? null

    return (
        <SafeAreaView edges={['top', 'bottom', 'left', 'right']} className="flex-1" style={{ backgroundColor: VIEWER.bg }}>
            {isFocused && <StatusBar style="light" />}

            <View className="h-14 flex-row items-center justify-end px-5">
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={close}>
                    <X size={20} color="#fff" />
                </TouchableOpacity>
            </View>

            {!reward ? (
                <View className="flex-1 items-center justify-center gap-4 px-8">
                    {rewards.isLoading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text className="text-center font-syne text-[13px]" style={{ color: VIEWER.muted }}>
                            This reward isn&apos;t available right now.
                        </Text>
                    )}
                </View>
            ) : (
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 20 }}
                >
                    <View className="gap-2">
                        <Text className="font-syne-bold text-[10px] tracking-[0.8px]" style={{ color: VIEWER.lime }}>
                            EXCLUSIVE REWARDS
                        </Text>
                        <Text accessibilityRole="header" className="font-orbitron text-[24px] leading-[30px] text-white">
                            The set is complete.
                        </Text>
                    </View>

                    <View className="overflow-hidden rounded-[4px]" style={{ aspectRatio: 16 / 10, backgroundColor: VIEWER.panel }}>
                        {!!reward.collection.heroImageUrl && (
                            <Image
                                source={{ uri: reward.collection.heroImageUrl }}
                                accessibilityIgnoresInvertColors
                                style={{ width: '100%', height: '100%' }}
                                contentFit="cover"
                            />
                        )}
                        <View className="absolute inset-0 items-center justify-center" style={{ backgroundColor: 'rgba(11,16,32,0.45)' }}>
                            <UnlockBadge onOpened={() => setRevealed(true)} />
                        </View>
                    </View>

                    <MotiView
                        from={{ opacity: 0, translateY: 12 }}
                        animate={{ opacity: revealed ? 1 : 0, translateY: revealed ? 0 : 12 }}
                        transition={{ type: 'timing', duration: 450 }}
                        style={{ gap: 20 }}
                    >
                        <View className="gap-2">
                            <Text className="font-orbitron text-[30px] leading-[38px] text-white">Unlocked!</Text>
                            <Text className="font-syne-semibold text-[13px] text-white">
                                {reward.collection.name} · {reward.collection.artist.name}
                            </Text>
                            <Text className="font-syne text-[12px] leading-[18px]" style={{ color: VIEWER.muted }}>
                                {drops ? `You claimed all ${drops} ${drops === 1 ? 'drop' : 'drops'}.` : 'You claimed every drop.'}
                                {'\n'}Now step behind the scenes.
                            </Text>
                        </View>

                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Open reward"
                            activeOpacity={0.85}
                            onPress={() =>
                                router.replace({ pathname: '/rewards/[rewardId]', params: { rewardId: reward.id } } as never)
                            }
                            className="h-12 flex-row items-center justify-between rounded-[4px] px-4"
                            style={{ backgroundColor: VIEWER.lime }}
                        >
                            <Text className="font-syne-bold text-[13px]" style={{ color: VIEWER.bg }}>
                                Open reward
                            </Text>
                            <ChevronRight size={18} color={VIEWER.bg} />
                        </TouchableOpacity>

                        <View className="gap-3">
                            <Text className="font-syne text-[11px]" style={{ color: VIEWER.muted }}>
                                {describeCounts(reward.itemCounts) || `${reward.itemTotal} items`}
                            </Text>
                            <Text className="font-syne text-[11px]" style={{ color: VIEWER.muted }}>
                                Saved to My Rewards
                            </Text>
                        </View>
                    </MotiView>
                </ScrollView>
            )}
        </SafeAreaView>
    )
}
