import { Image } from 'expo-image'
import React from 'react'
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const MAX_SCALE = 4

/**
 * An image you can pinch to zoom, drag while zoomed, and double-tap back to
 * fit (Figma 10 "Pinch to zoom"). Runs on the UI thread (gesture handler +
 * reanimated), so it stays smooth on a big poster.
 *
 * Wrapped in its own GestureHandlerRootView so it works whatever the screen
 * around it is mounted in.
 */
export default function ZoomableImage({
    uri,
    cacheKey,
    label,
    aspectRatio,
    onLoad,
}: {
    uri: string
    /** Signed links change on every fetch; a stable key stops expo-image downloading the file again. */
    cacheKey?: string
    label: string
    aspectRatio: number
    onLoad?: (size: { width: number; height: number }) => void
}) {
    const scale = useSharedValue(1)
    const savedScale = useSharedValue(1)
    const x = useSharedValue(0)
    const y = useSharedValue(0)
    const savedX = useSharedValue(0)
    const savedY = useSharedValue(0)

    const reset = () => {
        'worklet'
        scale.value = withTiming(1)
        savedScale.value = 1
        x.value = withTiming(0)
        y.value = withTiming(0)
        savedX.value = 0
        savedY.value = 0
    }

    const pinch = Gesture.Pinch()
        .onUpdate((e) => {
            scale.value = Math.min(MAX_SCALE, Math.max(1, savedScale.value * e.scale))
        })
        .onEnd(() => {
            if (scale.value <= 1.02) reset()
            else savedScale.value = scale.value
        })

    // Only drags while zoomed in, so at 1× the page still scrolls normally.
    const pan = Gesture.Pan()
        .minPointers(1)
        .onUpdate((e) => {
            if (savedScale.value <= 1) return
            x.value = savedX.value + e.translationX
            y.value = savedY.value + e.translationY
        })
        .onEnd(() => {
            savedX.value = x.value
            savedY.value = y.value
        })
        .manualActivation(true)
        .onTouchesMove((_e, state) => {
            if (savedScale.value > 1) state.activate()
            else state.fail()
        })

    const doubleTap = Gesture.Tap()
        .numberOfTaps(2)
        .onEnd(() => reset())

    const style = useAnimatedStyle(() => ({
        transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
    }))

    return (
        <GestureHandlerRootView style={{ width: '100%' }}>
            <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
                <Animated.View style={[{ width: '100%', aspectRatio }, style]}>
                    <Image
                        accessibilityLabel={label}
                        source={{ uri, cacheKey }}
                        contentFit="contain"
                        onLoad={(e) => onLoad?.({ width: e.source.width, height: e.source.height })}
                        style={{ width: '100%', height: '100%' }}
                    />
                </Animated.View>
            </GestureDetector>
        </GestureHandlerRootView>
    )
}
