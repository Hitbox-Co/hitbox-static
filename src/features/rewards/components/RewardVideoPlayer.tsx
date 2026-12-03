import { useEvent, useEventListener } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react-native'
import React, { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TouchableOpacity, View } from 'react-native'

import { formatClock } from '../utils/format'

const BAR = '#0b1020'
const TRACK = '#334155'

/**
 * The reward video player (Figma 07): the picture edge to edge with a play /
 * pause button in the middle, and a control bar under it — seek track, play /
 * pause, "04:18 / 12:48", mute and fullscreen. Built on `expo-video` (a native
 * module: needs a dev / release build, not Expo Go).
 *
 * The link is PINNED to the one this player started with. Reward links are
 * signed and the reward query refetches on every open, so `uri` changes while
 * the video plays — and `useVideoPlayer` builds a new player whenever its
 * source changes, which would restart the video from 0. A link that has expired
 * (the page sat open past its hour) fails to load; "Try again" then asks the
 * server for a newly signed one (`freshUri`) and swaps it in.
 */
export default function RewardVideoPlayer({
    uri,
    onDuration,
    freshUri,
}: {
    uri: string
    /** Asks the server for a newly signed link — "Try again" after the old one expired. */
    freshUri?: () => Promise<string | null>
    /** Seconds, once the file has loaded — the page shows it as "12 min 48 sec". */
    onDuration?: (seconds: number) => void
}) {
    const [pinned] = useState(uri)
    const viewRef = useRef<VideoView>(null)
    const [time, setTime] = useState(0)
    const [duration, setDuration] = useState(0)
    const [trackWidth, setTrackWidth] = useState(0)

    const player = useVideoPlayer(pinned, (p) => {
        p.timeUpdateEventInterval = 0.5
        p.play()
    })

    const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing })
    const { status } = useEvent(player, 'statusChange', { status: player.status })
    const { muted } = useEvent(player, 'mutedChange', { muted: player.muted })

    useEventListener(player, 'timeUpdate', ({ currentTime }) => setTime(currentTime))
    useEventListener(player, 'sourceLoad', ({ duration: d }) => {
        setDuration(d)
        onDuration?.(d)
    })

    const togglePlay = () => {
        if (isPlaying) {
            player.pause()
            return
        }
        // Finished: start over rather than sit on the last frame.
        if (duration > 0 && time >= duration - 0.5) player.currentTime = 0
        player.play()
    }

    const retry = async () => {
        // The likeliest failure is an expired link, so sign a new one first;
        // replaying the same URL would fail the same way.
        const next = (await freshUri?.().catch(() => null)) ?? uri
        try {
            await player.replaceAsync(next)
            player.play()
        } catch {
            // The error overlay stays up; the user can try again.
        }
    }

    const seekTo = (x: number) => {
        if (trackWidth <= 0 || duration <= 0) return
        const t = Math.min(duration, Math.max(0, (x / trackWidth) * duration))
        player.currentTime = t
        setTime(t)
    }

    const progress = duration > 0 ? Math.min(1, time / duration) : 0

    return (
        <View style={{ backgroundColor: BAR }}>
            <View style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' }}>
                <VideoView
                    ref={viewRef}
                    player={player}
                    nativeControls={false}
                    contentFit="contain"
                    fullscreenOptions={{ enable: true }}
                    style={{ width: '100%', height: '100%' }}
                />

                {status === 'error' ? (
                    <View className="absolute inset-0 items-center justify-center gap-3 bg-black/70 px-6">
                        <Text className="text-center font-syne text-[13px] text-white">Couldn&apos;t play this video.</Text>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={retry}
                            className="rounded-[30px] bg-white px-5 py-2"
                        >
                            <Text className="font-syne-bold text-[12px] text-[#111827]">Try again</Text>
                        </TouchableOpacity>
                    </View>
                ) : status === 'loading' ? (
                    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                        <ActivityIndicator color="#fff" />
                    </View>
                ) : (
                    <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center">
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}
                            activeOpacity={0.85}
                            onPress={togglePlay}
                            className="size-[52px] items-center justify-center rounded-full"
                            style={{ backgroundColor: 'rgba(11,16,32,0.6)' }}
                        >
                            {isPlaying ? <Pause size={24} color="#fff" /> : <Play size={24} color="#fff" />}
                        </TouchableOpacity>
                    </View>
                )}
            </View>

            {/* Playback controls */}
            <View className="gap-3 px-5 pb-3">
                <Pressable
                    accessibilityRole="adjustable"
                    accessibilityLabel="Seek"
                    accessibilityValue={{ text: `${formatClock(time)} of ${formatClock(duration)}` }}
                    onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
                    onPress={(e) => seekTo(e.nativeEvent.locationX)}
                    hitSlop={{ top: 10, bottom: 10 }}
                    className="h-[3px] justify-center"
                    style={{ backgroundColor: TRACK }}
                >
                    <View pointerEvents="none" className="h-full bg-white" style={{ width: `${progress * 100}%` }} />
                </Pressable>

                <View className="flex-row items-center gap-3">
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
                        hitSlop={8}
                        onPress={togglePlay}
                    >
                        {isPlaying ? <Pause size={20} color="#fff" /> : <Play size={20} color="#fff" />}
                    </TouchableOpacity>
                    <Text className="flex-1 font-dm text-[12px] text-white">
                        {formatClock(time)} / {formatClock(duration)}
                    </Text>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={muted ? 'Unmute' : 'Mute'}
                        hitSlop={8}
                        onPress={() => (player.muted = !muted)}
                    >
                        {muted ? <VolumeX size={20} color="#fff" /> : <Volume2 size={20} color="#fff" />}
                    </TouchableOpacity>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Full screen"
                        hitSlop={8}
                        onPress={() => viewRef.current?.enterFullscreen()}
                        className="ml-3"
                    >
                        <Maximize size={20} color="#fff" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    )
}
