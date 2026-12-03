import { router } from 'expo-router'
import { Lock, LockOpen } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'

import { useCollectionProgress } from '@/features/collections/api/getCollectionProgress'
import { ApiRequestError } from '@/lib/api'
import { describeApiError } from '@/lib/api-errors'
import { lockedCollectionId, useReward } from '../api/getRewards'
import RewardAccessLost from '../components/RewardAccessLost'
import RewardItemRow from '../components/RewardItemRow'
import { useRememberUnlocked } from '../hooks/useRewardMemory'
import RewardPageShell, { DisplayTitle, Overline } from '../components/RewardPageShell'
import {
    FILTER_LABEL,
    RewardFilter,
    filterCounts,
    formatUnlockedRelative,
    matchesFilter,
    overline,
} from '../utils/format'

const LIME = '#c8f330'
const FILTERS: RewardFilter[] = ['ALL', 'VIDEO', 'AUDIO', 'VISUAL']

/**
 * An opened reward (Figma 06 "Reward / All items", `GET /api/v1/rewards/:rewardId`):
 * what is inside, filtered by type, each item opening its own player or viewer.
 *
 * Signed links last 1 hour and the query refetches on every open (`gcTime: 0`),
 * so a link is never older than this visit. A file that cannot be served right
 * now has `url: null` and stays in the list, greyed, with "Try again later".
 */
export default function RewardDetailScreen({ rewardId }: { rewardId?: string }) {
    const { data, isLoading, error, refetch } = useReward(rewardId)
    const [filter, setFilter] = useState<RewardFilter>('ALL')
    // How many drops completed it, for the footer; the same cached query the collection pages use.
    const set = useCollectionProgress(data?.collection.id).data
    useRememberUnlocked(data ? [data.id] : [])

    if (isLoading) {
        return (
            <RewardPageShell title="Exclusive reward">
                <View className="mt-24 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            </RewardPageShell>
        )
    }

    // Locked again (403): it was yours, so access was lost — Figma 11.
    const lockedIn = lockedCollectionId(error)
    if (lockedIn) return <RewardAccessLost collectionId={lockedIn} />

    // Only with nothing to show: a failed background refetch keeps the list.
    if (!data) {
        const notFound = error instanceof ApiRequestError && error.status === 404
        return (
            <RewardPageShell title="Exclusive reward">
                <View className="mt-16 items-center gap-3 px-6">
                    <Lock size={36} color="#9ca3af" />
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                        {describeApiError(error, "Couldn't open this reward.")}
                    </Text>
                    <TouchableOpacity
                        onPress={() => (notFound ? router.back() : refetch())}
                        className="rounded-[30px] bg-[#111827] px-5 py-2"
                    >
                        <Text className="font-syne-bold text-[13px] text-white">{notFound ? 'Go Back' : 'Retry'}</Text>
                    </TouchableOpacity>
                </View>
            </RewardPageShell>
        )
    }

    const items = [...data.items].sort((a, b) => a.position - b.position)
    const counts = filterCounts(items)
    const shown = items.filter((i) => matchesFilter(i.kind, filter))
    const cover = data.collection.heroImageUrl
    const drops = set?.progress?.total ?? set?.drops.length ?? null
    const when = formatUnlockedRelative(data.unlockedAt)
    const footer = [
        drops ? `Collected all ${drops} ${drops === 1 ? 'drop' : 'drops'}` : null,
        when ? `Unlocked ${when === 'Today' || when === 'Yesterday' ? when.toLowerCase() : when}` : null,
    ]
        .filter(Boolean)
        .join(' · ')

    const open = (itemId: string) =>
        router.push({ pathname: '/rewards/[rewardId]/[itemId]', params: { rewardId: data.id, itemId } } as never)

    return (
        <RewardPageShell title="Exclusive reward">
            <View className="gap-2">
                <Overline>{overline(data.collection.artist.name, data.collection.name)}</Overline>
                <DisplayTitle>Inside the collection</DisplayTitle>
                <Text className="font-syne text-[13px] leading-5 text-[#6b7280]">
                    {data.description?.trim() || 'Made for the collectors who go all in.'}
                </Text>
            </View>

            <View className="h-[38px] flex-row items-center gap-2.5 rounded-[4px] bg-[#0b1020] px-3">
                <LockOpen size={16} color={LIME} />
                <Text className="font-syne-semibold text-[12px] text-white">
                    Unlocked · {data.itemTotal} exclusive {data.itemTotal === 1 ? 'item' : 'items'}
                </Text>
            </View>

            {/* Filter chips — a type with nothing in it gets no chip */}
            <View className="-mt-1 flex-row flex-wrap gap-2">
                {FILTERS.filter((f) => f === 'ALL' || counts[f] > 0).map((f) => {
                    const active = f === filter
                    return (
                        <TouchableOpacity
                            key={f}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                            accessibilityLabel={`${FILTER_LABEL[f]}, ${counts[f]}`}
                            activeOpacity={0.85}
                            onPress={() => setFilter(f)}
                            className={`h-8 justify-center rounded-[4px] px-3 ${active ? 'bg-[#111827]' : 'bg-[#eef2f7]'}`}
                        >
                            <Text className={`font-syne-semibold text-[11px] ${active ? 'text-white' : 'text-[#374151]'}`}>
                                {FILTER_LABEL[f]} {counts[f]}
                            </Text>
                        </TouchableOpacity>
                    )
                })}
            </View>

            <View className="-mt-2">
                {shown.map((item) => (
                    <RewardItemRow
                        key={item.id}
                        item={item}
                        cover={cover}
                        onOpen={() => open(item.id)}
                        onRetry={() => refetch()}
                    />
                ))}
                {shown.length === 0 && (
                    <Text className="py-6 text-center font-syne text-[13px] text-[#6b7280]">Nothing here yet.</Text>
                )}
            </View>

            {!!footer && (
                <View className="rounded-[4px] bg-[#f1f5fb] px-3 py-3.5">
                    <Text className="font-syne text-[11px] text-[#6b7280]">{footer}</Text>
                </View>
            )}
        </RewardPageShell>
    )
}
