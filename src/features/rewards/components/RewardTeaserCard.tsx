import { router } from 'expo-router'
import { ChevronRight, Lock, LockOpen } from 'lucide-react-native'
import React from 'react'
import { Image, Text, TouchableOpacity, View } from 'react-native'

import { useCollectionProgress } from '@/features/collections/api/getCollectionProgress'
import { CollectionSetDrop } from '@/features/collections/types/collection'
import { useRewardTeaser } from '../api/getRewards'
import { useRememberUnlocked, useSeenUnlocked } from '../hooks/useRewardMemory'
import { describeCounts } from '../utils/format'

/** Figma "Exclusive reward / State": a dark card, lime accents. */
const CARD = '#0b1020'
const ROW = '#151b2e'
const LIME = '#c8f330'
const TRACK = '#334155'
const MUTED = '#94a3b8'

/** The preview strip shows at most this many drop covers, so each stays a readable size. */
const MAX_THUMBS = 4
/** More segments than this stop being legible in a card this wide. */
const MAX_SEGMENTS = 20
const MAX_MISSING_ROWS = 3

/**
 * The exclusive-reward block on a drop (or collection) page (Figma 01–04).
 *
 * Locked: the covers of the collection's drops, blurred; "A little more. A lot
 * inside."; a progress bar with one segment per drop; the drops still missing.
 * Unlocked: the same covers, sharp, "Unlocked!" and an Open reward button.
 *
 * The covers are not reward artwork — the reward endpoint never carries files —
 * they are the collection's own drops, from `GET /collections/:id/progress` (the
 * same query the collection screen uses, so it is usually already cached). If it
 * has not answered, the card simply renders without the strip and without the
 * thumbnails on the missing rows; it never waits on it.
 *
 * Lost (Figma 11): locked again after being unlocked — "No longer unlocked",
 * "Collect the full set to get back in." The API cannot tell lost from never
 * unlocked, so it is `lost` from the caller (the Access lost page knows) or a
 * reward this phone remembers seeing unlocked (`rewardMemory`).
 *
 * Hidden when signed out or when the collection has no live reward (404).
 */
export default function RewardTeaserCard({
    collectionId,
    lost: lostProp = false,
}: {
    collectionId: string | null | undefined
    /** Force the "No longer unlocked" state (the caller knows access was lost). */
    lost?: boolean
}) {
    const { data } = useRewardTeaser(collectionId)
    // `collection.id` is always present on the teaser, so this reuses the id the server vouched for.
    const set = useCollectionProgress(data?.collection.id).data
    const seen = useSeenUnlocked().data
    useRememberUnlocked(data?.unlocked ? [data.reward.id] : [])
    if (!data) return null

    const { reward, progress, unlocked, collection } = data
    const lost = !unlocked && (lostProp || !!seen?.includes(reward.id))
    const counts = describeCounts(reward.itemCounts)
    const remaining = Math.max(0, progress.required - progress.collected)
    const drops = set?.drops ?? []
    const dropById = new Map(drops.map((d) => [d.id, d]))
    const segments = Math.min(progress.required, MAX_SEGMENTS)
    // Past 20 drops one segment stands for several, so scale rather than count.
    // One owned drop always shows; the bar is full only when the set is.
    const filled =
        progress.collected >= progress.required
            ? segments
            : Math.min(segments - 1, Math.max(progress.collected > 0 ? 1 : 0, Math.round((progress.collected / progress.required) * segments)))
    const missing = progress.missing.slice(0, MAX_MISSING_ROWS)
    const hiddenMissing = progress.missing.length - missing.length

    return (
        <View className="gap-3">
            <View className="gap-4 rounded-[14px] p-5" style={{ backgroundColor: CARD }}>
                <View className="flex-row items-center gap-2">
                    {unlocked ? <LockOpen size={14} color={LIME} /> : <Lock size={14} color="#e2e8f0" />}
                    <Text
                        className="font-syne-bold text-[10px] uppercase tracking-[1.2px]"
                        style={{ color: unlocked ? LIME : '#e2e8f0' }}
                    >
                        Exclusive reward
                    </Text>
                </View>

                {drops.length > 0 && <CoverStrip drops={drops.slice(0, MAX_THUMBS)} locked={!unlocked} />}

                <View className="gap-1">
                    <Text className="font-orbitron text-[20px] leading-[26px] text-white">
                        {unlocked ? 'Unlocked!' : lost ? 'No longer unlocked' : 'A little more. A lot inside.'}
                    </Text>
                    {!!counts && (
                        <Text className="font-syne text-[12px]" style={{ color: '#cbd5e1' }}>
                            {counts}
                        </Text>
                    )}
                </View>

                {unlocked ? (
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Open reward"
                        activeOpacity={0.85}
                        onPress={() =>
                            router.push({ pathname: '/rewards/[rewardId]', params: { rewardId: reward.id } } as never)
                        }
                        className="h-11 flex-row items-center justify-between rounded-[6px] bg-white px-4"
                    >
                        <Text className="font-syne-bold text-[13px] text-[#2563eb]">Open reward</Text>
                        <ChevronRight size={16} color="#2563eb" />
                    </TouchableOpacity>
                ) : (
                    <>
                        <View className="gap-2">
                            <Text className="font-syne-bold text-[13px] text-white">
                                {progress.required === 0
                                    ? 'Not available yet'
                                    : lost
                                      ? 'Collect the full set to get back in.'
                                      : `Collect ${remaining} more ${remaining === 1 ? 'drop' : 'drops'} to unlock`}
                            </Text>
                            {progress.required > 0 && (
                                <>
                                    <Text className="font-syne text-[11px]" style={{ color: MUTED }}>
                                        {progress.collected} of {progress.required} collected
                                    </Text>
                                    <View
                                        accessible
                                        accessibilityRole="progressbar"
                                        accessibilityValue={{ min: 0, max: progress.required, now: progress.collected }}
                                        className="flex-row gap-1"
                                    >
                                        {Array.from({ length: segments }, (_, i) => (
                                            <View
                                                key={i}
                                                className="h-1 flex-1 rounded-full"
                                                style={{ backgroundColor: i < filled ? LIME : TRACK }}
                                            />
                                        ))}
                                    </View>
                                </>
                            )}
                        </View>

                        {missing.map((drop) => (
                            <MissingRow
                                key={drop.dropId}
                                name={drop.name}
                                dropId={drop.dropId}
                                collectionId={collection.id}
                                cover={dropById.get(drop.dropId)}
                            />
                        ))}
                        {hiddenMissing > 0 && (
                            <Text className="font-syne text-[11px]" style={{ color: MUTED }}>
                                + {hiddenMissing} more to collect
                            </Text>
                        )}
                    </>
                )}

                <Text className="font-syne text-[11px]" style={{ color: MUTED }}>
                    {unlocked ? `Yours for completing ${collection.name}.` : 'Tap each physical drop to claim it.'}
                </Text>
            </View>

            {!unlocked && !lostProp && (
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">
                    One claimed item per drop counts. Extra copies of the same drop won't complete the set.
                </Text>
            )}

            {/* Figma 02 / 04: once complete, name the set that opened it. */}
            {unlocked && drops.length > 0 && (
                <View className="gap-1.5">
                    <Text className="font-syne-bold text-[10px] uppercase tracking-[1.2px] text-[#6b7280]">The collection</Text>
                    <Text className="font-syne text-[12px] leading-[18px] text-[#374151]">
                        {drops.map((d, i) => `${String(i + 1).padStart(2, '0')}  ${d.name}`).join('    /    ')}
                    </Text>
                </View>
            )}
        </View>
    )
}

/** The drop covers: blurred behind a lock while the reward is locked, sharp once it opens. */
function CoverStrip({ drops, locked }: { drops: CollectionSetDrop[]; locked: boolean }) {
    return (
        <View className="flex-row gap-2">
            {drops.map((drop) => (
                <View key={drop.id} className="aspect-square flex-1 overflow-hidden rounded-[6px]" style={{ backgroundColor: ROW }}>
                    {!!drop.imageUrl && (
                        <Image
                            source={{ uri: drop.imageUrl }}
                            resizeMode="cover"
                            blurRadius={locked ? 14 : 0}
                            accessibilityIgnoresInvertColors
                            style={{ width: '100%', height: '100%' }}
                        />
                    )}
                    {locked && <View className="absolute inset-0" style={{ backgroundColor: 'rgba(11,16,32,0.35)' }} />}
                </View>
            ))}
            {locked && (
                <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                    <View
                        className="size-10 items-center justify-center rounded-[6px] border"
                        style={{ backgroundColor: CARD, borderColor: '#1e293b' }}
                    >
                        <Lock size={16} color="#e2e8f0" />
                    </View>
                </View>
            )}
        </View>
    )
}

/**
 * A drop still to collect: its cover, name and a way into its Drop detail page
 * (Figma 03), opened in the collection's context so it shows this same card.
 */
function MissingRow({
    name,
    dropId,
    collectionId,
    cover,
}: {
    name: string
    dropId: string
    collectionId: string
    cover: CollectionSetDrop | undefined
}) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`View ${name}`}
            activeOpacity={0.8}
            onPress={() =>
                router.push({ pathname: '/collectible/[productId]', params: { productId: dropId, collectionId } } as never)
            }
            className="flex-row items-center gap-3 rounded-[6px] p-2"
            style={{ backgroundColor: ROW }}
        >
            <View className="size-10 overflow-hidden rounded-[4px]" style={{ backgroundColor: '#1e293b' }}>
                {!!cover?.imageUrl && (
                    <Image source={{ uri: cover.imageUrl }} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
                )}
            </View>
            <View className="flex-1">
                <Text numberOfLines={1} className="font-syne-semibold text-[13px] text-white">
                    {name}
                </Text>
                <Text className="font-syne text-[11px]" style={{ color: MUTED }}>
                    Missing drop · View drop
                </Text>
            </View>
            <ChevronRight size={16} color="#e2e8f0" />
        </TouchableOpacity>
    )
}
