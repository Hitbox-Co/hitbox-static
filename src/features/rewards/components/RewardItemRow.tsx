import { Image } from 'expo-image'
import { ChevronRight, Image as ImageIcon, Music, Play } from 'lucide-react-native'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

import { RewardItem } from '../types/reward'
import { itemMeta, rewardCacheKey } from '../utils/format'

/**
 * An item's square thumbnail with its type in the corner (Figma 06 "Reward
 * artwork"). Images and GIFs show themselves; video and music have no frame of
 * their own in the API, so they wear the collection's cover.
 */
export function RewardItemThumb({ item, cover, size }: { item: RewardItem; cover: string | null; size: number }) {
    const visual = item.kind === 'IMAGE' || item.kind === 'GIF'
    const uri = visual && item.url ? item.url : cover
    const Icon = item.kind === 'VIDEO' ? Play : item.kind === 'AUDIO' ? Music : ImageIcon

    return (
        <View className="overflow-hidden rounded-[4px] bg-[#e5e7eb]" style={{ width: size, height: size }}>
            {!!uri && (
                <Image
                    source={{ uri, cacheKey: visual && item.url ? rewardCacheKey(item) : undefined }}
                    accessibilityIgnoresInvertColors
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                />
            )}
            <View className="absolute bottom-1.5 left-1.5 size-5 items-center justify-center rounded-[3px] bg-white">
                <Icon size={11} color="#111827" />
            </View>
        </View>
    )
}

/**
 * One row of a reward's list (Figma 06). A file the server cannot serve right
 * now (`url: null` — still scanning, removed or flagged) is shown, greyed, with
 * "Try again later" instead of a way in.
 */
export default function RewardItemRow({
    item,
    cover,
    onOpen,
    onRetry,
}: {
    item: RewardItem
    cover: string | null
    onOpen: () => void
    onRetry: () => void
}) {
    if (!item.url) {
        return (
            <View className="flex-row items-center gap-4 rounded-[4px] bg-[#f5f8fc] py-1">
                <View style={{ opacity: 0.5 }}>
                    <RewardItemThumb item={item} cover={cover} size={76} />
                </View>
                <View className="flex-1 gap-1 py-3">
                    <Text numberOfLines={2} className="font-syne-semibold text-[14px] text-[#111827]">{item.title}</Text>
                    <Text className="font-syne text-[11px] text-[#6b7280]">Unavailable right now</Text>
                    <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={onRetry} className="self-start">
                        <Text className="font-syne-semibold text-[11px] text-[#2563eb]">Try again later</Text>
                    </TouchableOpacity>
                </View>
            </View>
        )
    }

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${itemMeta(item)}`}
            activeOpacity={0.8}
            onPress={onOpen}
            className="flex-row items-center gap-4 py-1"
        >
            <RewardItemThumb item={item} cover={cover} size={76} />
            <View className="flex-1 flex-row items-center self-stretch border-b border-[#e5e7eb]">
                <View className="flex-1 gap-1 py-3">
                    <Text numberOfLines={2} className="font-syne-semibold text-[14px] text-[#111827]">{item.title}</Text>
                    <Text className="font-syne text-[11px] text-[#6b7280]">{itemMeta(item)}</Text>
                </View>
                <ChevronRight size={16} color="#6b7280" />
            </View>
        </TouchableOpacity>
    )
}
