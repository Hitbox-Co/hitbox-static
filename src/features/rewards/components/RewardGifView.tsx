import { Image } from 'expo-image'
import { Pause, Play } from 'lucide-react-native'
import React, { useRef, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

import { ItemViewProps } from '../types/itemView'
import { overline, rewardCacheKey } from '../utils/format'
import RewardViewerShell, { ItemPosition, VIEWER, ViewerOverline } from './RewardViewerShell'

/**
 * The GIF viewer (Figma 09): the loop in a dark frame, playing by itself, with
 * a Pause / Play loop button. `expo-image` animates GIFs; its ref stops and
 * restarts the animation in place.
 */
export default function RewardGifView({ reward, item, index, total }: ItemViewProps) {
    const imageRef = useRef<Image>(null)
    // Pinned like the players: a refetch signs a new link, which would restart a paused loop.
    const [pinned] = useState(item.url)
    const [playing, setPlaying] = useState(true)
    const [ratio, setRatio] = useState(1)

    const toggle = () => {
        if (playing) imageRef.current?.stopAnimating()
        else imageRef.current?.startAnimating()
        setPlaying(!playing)
    }

    return (
        <RewardViewerShell title={item.title}>
            <ViewerOverline>{overline(reward.collection.artist.name, reward.collection.name)}</ViewerOverline>

            <View className="overflow-hidden rounded-[4px]" style={{ backgroundColor: VIEWER.panel }}>
                <Image
                    ref={imageRef}
                    accessibilityLabel={item.title}
                    source={{ uri: pinned ?? undefined, cacheKey: rewardCacheKey(item) }}
                    autoplay
                    contentFit="contain"
                    onLoad={(e) => {
                        const { width, height } = e.source
                        if (width > 0 && height > 0) setRatio(width / height)
                    }}
                    style={{ width: '100%', aspectRatio: ratio }}
                />
                <View className="absolute left-2.5 top-2.5 rounded-[3px] px-1.5 py-0.5" style={{ backgroundColor: 'rgba(11,16,32,0.75)' }}>
                    <Text className="font-syne-bold text-[9px] tracking-[0.6px] text-white">GIF</Text>
                </View>
            </View>

            <View className="gap-2">
                <Text accessibilityRole="header" className="font-orbitron text-[22px] leading-[28px] text-white">
                    {item.title}
                </Text>
                <Text className="font-syne text-[12px]" style={{ color: VIEWER.muted }}>
                    Animated loop · Plays automatically
                </Text>
            </View>

            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={playing ? 'Pause loop' : 'Play loop'}
                activeOpacity={0.85}
                onPress={toggle}
                className="h-11 flex-row items-center justify-between rounded-[4px] bg-white px-4"
            >
                <Text className="font-syne-bold text-[13px] text-[#2563eb]">{playing ? 'Pause loop' : 'Play loop'}</Text>
                {playing ? <Pause size={16} color="#2563eb" /> : <Play size={16} color="#2563eb" />}
            </TouchableOpacity>

            <ItemPosition index={index} total={total} dark />
        </RewardViewerShell>
    )
}
