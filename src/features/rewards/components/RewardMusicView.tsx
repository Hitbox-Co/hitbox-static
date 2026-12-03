import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio'
import { Image } from 'expo-image'
import { ChevronLeft, Pause, Play, SkipForward } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import { Pressable, Text, TouchableOpacity, View } from 'react-native'

import { ItemViewProps } from '../types/itemView'
import { formatClock, formatLength, overline } from '../utils/format'
import { waveformBars } from '../utils/waveform'
import RewardPageShell, { DisplayTitle, Overline } from './RewardPageShell'
import { ItemPosition } from './RewardViewerShell'

const BAR_COUNT = 58
const PLAYED = '#2563eb'
const UNPLAYED = '#cbd5e1'
/** Within this many seconds of the start, "previous" goes to the previous track instead of restarting. */
const RESTART_WINDOW = 3

/**
 * The reward music player (Figma 08): cover, title, a waveform that is also
 * the seek bar, the clock, and previous / play-pause / next. Built on
 * `expo-audio` (native module: dev / release build, not Expo Go).
 *
 * Plays through the silent switch on iOS — someone who opens a track means to
 * hear it. Stops when the screen goes (the player is released on unmount);
 * there is no background playback.
 *
 * Like the video player, the signed link is pinned to the one playback started
 * with, so a refetch of the reward (fresh links) does not restart the track.
 */
export default function RewardMusicView({ reward, item, index, total, prev, next, goTo }: ItemViewProps) {
    const [pinned] = useState(item.url ?? '')
    const [trackWidth, setTrackWidth] = useState(0)
    const player = useAudioPlayer(pinned, { updateInterval: 250 })
    const status = useAudioPlayerStatus(player)

    useEffect(() => {
        setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})
        player.play()
    }, [player])

    const duration = status.duration || 0
    const time = status.currentTime || 0
    const progress = duration > 0 ? Math.min(1, time / duration) : 0
    const bars = waveformBars(item.id, BAR_COUNT)
    const artist = reward.collection.artist.name
    const cover = reward.collection.heroImageUrl

    const togglePlay = () => {
        if (status.playing) {
            player.pause()
            return
        }
        if (status.didJustFinish || (duration > 0 && time >= duration - 0.25)) player.seekTo(0)
        player.play()
    }

    const onPrevious = () => {
        if (time > RESTART_WINDOW || !prev) player.seekTo(0)
        else goTo(prev)
    }

    const seekTo = (x: number) => {
        if (trackWidth <= 0 || duration <= 0) return
        player.seekTo(Math.min(duration, Math.max(0, (x / trackWidth) * duration)))
    }

    return (
        <RewardPageShell title={item.title}>
            <Overline>{overline(artist, reward.collection.name)}</Overline>

            <View className="items-center">
                <View className="aspect-square w-full max-w-[300px] overflow-hidden rounded-[4px] bg-[#e5e7eb]">
                    {!!cover && (
                        <Image
                            source={{ uri: cover }}
                            accessibilityIgnoresInvertColors
                            style={{ width: '100%', height: '100%' }}
                            contentFit="cover"
                        />
                    )}
                </View>
            </View>

            <View className="gap-2">
                <DisplayTitle size={26}>{item.title}</DisplayTitle>
                <Text className="font-syne text-[13px] text-[#6b7280]">
                    {duration > 0 ? `${artist} · ${formatLength(duration)}` : `${artist} · Music`}
                </Text>
            </View>

            {/* Waveform = seek bar */}
            <View className="gap-2">
                <Pressable
                    accessibilityRole="adjustable"
                    accessibilityLabel="Seek"
                    accessibilityValue={{ text: `${formatClock(time)} of ${formatClock(duration)}` }}
                    onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
                    onPress={(e) => seekTo(e.nativeEvent.locationX)}
                    className="h-[54px] flex-row items-center justify-between"
                >
                    {bars.map((h, i) => (
                        <View
                            key={i}
                            pointerEvents="none"
                            className="w-[3px] rounded-full"
                            style={{
                                height: `${Math.round(h * 100)}%`,
                                backgroundColor: (i + 0.5) / bars.length <= progress ? PLAYED : UNPLAYED,
                            }}
                        />
                    ))}
                </Pressable>
                <View className="flex-row justify-between">
                    <Text className="font-dm text-[11px] text-[#6b7280]">{formatClock(time)}</Text>
                    <Text className="font-dm text-[11px] text-[#6b7280]">{formatClock(duration)}</Text>
                </View>
            </View>

            {/* Controls */}
            <View className="flex-row items-center justify-center gap-14">
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous" hitSlop={12} onPress={onPrevious}>
                    <ChevronLeft size={26} color="#111827" />
                </TouchableOpacity>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={status.playing ? 'Pause' : 'Play'}
                    activeOpacity={0.85}
                    onPress={togglePlay}
                    className="size-16 items-center justify-center rounded-full bg-[#111827]"
                >
                    {status.playing ? <Pause size={24} color="#fff" /> : <Play size={24} color="#fff" />}
                </TouchableOpacity>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Next"
                    accessibilityState={{ disabled: !next }}
                    disabled={!next}
                    hitSlop={12}
                    onPress={() => next && goTo(next)}
                    style={{ opacity: next ? 1 : 0.3 }}
                >
                    <SkipForward size={24} color="#111827" />
                </TouchableOpacity>
            </View>

            <ItemPosition index={index} total={total} />
        </RewardPageShell>
    )
}
