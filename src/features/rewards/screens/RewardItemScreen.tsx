import { requireOptionalNativeModule } from 'expo'
import { router } from 'expo-router'
import { ChevronRight, Lock } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'

import { describeApiError } from '@/lib/api-errors'
import { lockedCollectionId, useReward } from '../api/getRewards'
import RewardAccessLost from '../components/RewardAccessLost'
import RewardGifView from '../components/RewardGifView'
import RewardPageShell, { DisplayTitle, Overline } from '../components/RewardPageShell'
import RewardPosterView from '../components/RewardPosterView'
import { RewardItemThumb } from '../components/RewardItemRow'
import { ItemPosition } from '../components/RewardViewerShell'
import { ItemViewProps } from '../types/itemView'
import { RewardItem } from '../types/reward'
import { formatLength, itemMeta, overline } from '../utils/format'

/**
 * The video and music players are loaded here, on demand, and only when the
 * build has their native module. expo-video / expo-audio call
 * `requireNativeModule` as they load, which THROWS in a dev client built
 * before they were added — and expo-router loads every route at start, so a
 * top-level import took the whole app down. This way an old build only loses
 * these two players ("Update the app to play this").
 */
function loadPlayer<T>(nativeModule: 'ExpoVideo' | 'ExpoAudio', load: () => T): T | null {
    return requireOptionalNativeModule(nativeModule) ? load() : null
}

const loadVideoPlayer = () =>
    loadPlayer('ExpoVideo', () => (require('../components/RewardVideoPlayer') as typeof import('../components/RewardVideoPlayer')).default)
const loadMusicView = () =>
    loadPlayer('ExpoAudio', () => (require('../components/RewardMusicView') as typeof import('../components/RewardMusicView')).default)

/**
 * One item of an unlocked reward. Loads the reward (`GET /rewards/:rewardId`,
 * refetched on every open so the signed link is fresh) and hands the item to
 * the viewer for its type:
 *
 *   VIDEO → the video player below (Figma 07)
 *   AUDIO → RewardMusicView (Figma 08)
 *   GIF   → RewardGifView (Figma 09)
 *   IMAGE → RewardPosterView (Figma 10)
 *
 * Each viewer is keyed by item, so moving to the next item starts a fresh
 * player. A 403 means the reward is locked again → Access lost (Figma 11).
 */
export default function RewardItemScreen({ rewardId, itemId }: { rewardId?: string; itemId?: string }) {
    const { data, isLoading, isError, error, refetch } = useReward(rewardId)

    if (isLoading) {
        return (
            <RewardPageShell title="Exclusive reward">
                <View className="mt-24 items-center">
                    <ActivityIndicator size="large" color="#2563eb" />
                </View>
            </RewardPageShell>
        )
    }

    const lockedIn = lockedCollectionId(error)
    if (lockedIn) return <RewardAccessLost collectionId={lockedIn} />

    const items = data ? [...data.items].sort((a, b) => a.position - b.position) : []
    const index = items.findIndex((i) => i.id === itemId)
    const item = index >= 0 ? items[index] : null

    // Only with nothing to show: a failed background refetch keeps the item
    // on screen (TanStack keeps `data`), so a playing track is not cut off.
    if (!data || !item) {
        const failed = isError && !data
        return (
            <RewardPageShell title="Exclusive reward">
                <View className="mt-16 items-center gap-3 px-6">
                    <Lock size={36} color="#9ca3af" />
                    <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                        {failed ? describeApiError(error, "Couldn't open this item.") : "This item isn't available."}
                    </Text>
                    <TouchableOpacity
                        onPress={() => (failed ? refetch() : router.back())}
                        className="rounded-[30px] bg-[#111827] px-5 py-2"
                    >
                        <Text className="font-syne-bold text-[13px] text-white">{failed ? 'Retry' : 'Go Back'}</Text>
                    </TouchableOpacity>
                </View>
            </RewardPageShell>
        )
    }

    const props: ItemViewProps = {
        reward: data,
        item,
        index,
        total: items.length,
        prev: items[index - 1] ?? null,
        next: items[index + 1] ?? null,
        goTo: (target: RewardItem) =>
            router.replace({ pathname: '/rewards/[rewardId]/[itemId]', params: { rewardId: data.id, itemId: target.id } } as never),
    }

    // A link signed again, for a player whose old one ran out.
    const freshUrl = async () => (await refetch()).data?.items.find((i) => i.id === item.id)?.url ?? null

    if (item.url && item.kind === 'AUDIO') {
        const RewardMusicView = loadMusicView()
        if (RewardMusicView) return <RewardMusicView key={item.id} {...props} />
        return <VideoItemView key={item.id} {...props} onRetry={() => refetch()} freshUrl={freshUrl} />
    }
    if (item.url && item.kind === 'GIF') return <RewardGifView key={item.id} {...props} />
    if (item.url && item.kind === 'IMAGE') return <RewardPosterView key={item.id} {...props} />
    return <VideoItemView key={item.id} {...props} onRetry={() => refetch()} freshUrl={freshUrl} />
}

/**
 * Figma 07: the video edge to edge, its title and length, Up next, and
 * "1 of 3 items". Also the fallback for a file the server cannot serve right
 * now, or of a type it does not know.
 */
function VideoItemView({
    reward,
    item,
    index,
    total,
    next,
    goTo,
    onRetry,
    freshUrl,
}: ItemViewProps & { onRetry: () => void; freshUrl: () => Promise<string | null> }) {
    const [length, setLength] = useState(0)
    const RewardVideoPlayer = item.url && item.kind === 'VIDEO' ? loadVideoPlayer() : null
    // A track lands here only when this build has no audio player.
    const needsUpdate = !!item.url && (item.kind === 'AUDIO' || (item.kind === 'VIDEO' && !RewardVideoPlayer))
    const artist = reward.collection.artist.name
    const cover = reward.collection.heroImageUrl
    const subline =
        item.kind === 'VIDEO' && length > 0 ? `${artist} · ${formatLength(length)}` : `${artist} · ${itemMeta(item)}`

    return (
        <RewardPageShell title={item.title}>
            <Overline>{overline(artist, reward.collection.name)}</Overline>

            <View style={{ marginHorizontal: -20 }}>
                {item.url && RewardVideoPlayer ? (
                    <RewardVideoPlayer uri={item.url} onDuration={setLength} freshUri={freshUrl} />
                ) : (
                    <View className="aspect-video items-center justify-center gap-2 bg-[#f5f8fc] px-6">
                        <Text className="text-center font-syne text-[13px] text-[#6b7280]">
                            {needsUpdate
                                ? 'Update the app to play this.'
                                : item.url
                                  ? "This file can't be shown here."
                                  : 'Unavailable right now'}
                        </Text>
                        {!item.url && (
                            <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={onRetry}>
                                <Text className="font-syne-semibold text-[12px] text-[#2563eb]">Try again later</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>

            <View className="gap-2">
                <DisplayTitle size={26}>{item.title}</DisplayTitle>
                <Text className="font-syne text-[13px] text-[#6b7280]">{subline}</Text>
            </View>

            {!!next && (
                <View className="gap-3">
                    <Overline>UP NEXT</Overline>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Up next: ${next.title}`}
                        activeOpacity={0.85}
                        onPress={() => goTo(next)}
                        className="flex-row items-center gap-4 rounded-[4px] bg-[#f1f5fb] p-2.5"
                    >
                        <RewardItemThumb item={next} cover={cover} size={70} />
                        <View className="flex-1 gap-1">
                            <Text numberOfLines={2} className="font-syne-bold text-[14px] text-[#111827]">{next.title}</Text>
                            <Text className="font-syne text-[11px] text-[#6b7280]">{itemMeta(next)}</Text>
                        </View>
                        <ChevronRight size={18} color="#111827" />
                    </TouchableOpacity>
                </View>
            )}

            <ItemPosition index={index} total={total} />
        </RewardPageShell>
    )
}
