import { Download } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'

import { useSavePoster } from '../hooks/useSavePoster'
import { ItemViewProps } from '../types/itemView'
import { posterMeta, rewardCacheKey } from '../utils/format'
import RewardViewerShell, { ItemPosition, VIEWER } from './RewardViewerShell'
import ZoomableImage from './ZoomableImage'

/** Portrait until the real size is known — posters usually are. */
const DEFAULT_RATIO = 2 / 3

/**
 * The poster / image viewer (Figma 10): the image, pinch-to-zoom, its type,
 * pixel size and file size, and Download poster (saved to the phone's photos).
 */
export default function RewardPosterView({ item, index, total }: ItemViewProps) {
    const [pixels, setPixels] = useState<{ width: number; height: number } | null>(null)
    const { save, saving } = useSavePoster()
    const ratio = pixels && pixels.width > 0 && pixels.height > 0 ? pixels.width / pixels.height : DEFAULT_RATIO
    const meta = posterMeta(item, pixels)

    return (
        <RewardViewerShell title={item.title}>
            <View className="items-center">
                <View className="w-full max-w-[300px] overflow-hidden rounded-[4px]" style={{ backgroundColor: VIEWER.panel }}>
                    {!!item.url && <ZoomableImage uri={item.url} cacheKey={rewardCacheKey(item)} label={item.title} aspectRatio={ratio} onLoad={setPixels} />}
                </View>
            </View>

            <View className="gap-2">
                <Text accessibilityRole="header" className="font-orbitron text-[18px] leading-[24px] text-white">
                    {item.title}
                </Text>
                {!!meta && (
                    <Text className="font-dm text-[12px]" style={{ color: VIEWER.muted }}>
                        {meta}
                    </Text>
                )}
            </View>

            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Download poster"
                accessibilityState={{ busy: saving }}
                activeOpacity={0.85}
                disabled={saving}
                onPress={() => save(item)}
                className="h-11 flex-row items-center justify-between rounded-[4px] bg-white px-4"
            >
                <Text className="font-syne-bold text-[13px] text-[#2563eb]">{saving ? 'Saving…' : 'Download poster'}</Text>
                {saving ? <ActivityIndicator size="small" color="#2563eb" /> : <Download size={16} color="#2563eb" />}
            </TouchableOpacity>

            <Text className="font-syne text-[11px]" style={{ color: VIEWER.muted }}>
                Pinch to zoom · Double-tap to fit
            </Text>

            <ItemPosition index={index} total={total} dark />
        </RewardViewerShell>
    )
}
