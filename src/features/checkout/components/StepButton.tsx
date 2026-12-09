import { ArrowUpRight, Check } from 'lucide-react-native'
import React, { useEffect, useRef, useState } from 'react'
import { GestureResponderEvent, LayoutChangeEvent, Pressable, Text, View } from 'react-native'
import Animated, {
    Easing,
    SharedValue,
    interpolate,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSequence,
    withSpring,
    withTiming,
} from 'react-native-reanimated'

/** How long the "go" plays before the next step opens. */
const GO_MS = 560

const BLUE = '#2563eb'
const BURST_COLORS = ['#2563eb', '#60a5fa', '#93c5fd', '#38bdf8']
const BURST_COUNT = 10

/**
 * The black step button (Checkout, Continue to review) with a "go" moment:
 *
 * 1. it presses in and bounces back a touch bigger,
 * 2. a blue wave spreads from where the finger touched and fills the button,
 * 3. the label lifts away and a check pops in,
 * 4. the arrow launches off the top right and a burst of blue sparks flies out,
 *
 * then `onPress` runs and the next screen slides in. A second tap while it plays
 * is ignored. With Reduce Motion on, it moves on at once.
 */
export function StepButton({
    label,
    doneLabel = "Let's go",
    onPress,
    disabled,
}: {
    label: string
    /** What the button says once tapped, e.g. "Let's go" or "Almost there". */
    doneLabel?: string
    onPress: () => void
    disabled?: boolean
}) {
    const reduced = useReducedMotion()
    const press = useSharedValue(1)
    const wave = useSharedValue(0)
    const swap = useSharedValue(0)
    const launch = useSharedValue(0)
    const burst = useSharedValue(0)
    const [size, setSize] = useState({ w: 0, h: 46 })
    const [origin, setOrigin] = useState({ x: 0, y: 23 })
    const going = useRef(false)
    const timers = useRef<ReturnType<typeof setTimeout>[]>([])

    useEffect(() => () => timers.current.forEach(clearTimeout), [])

    const reset = () => {
        going.current = false
        press.value = 1
        wave.value = 0
        swap.value = 0
        launch.value = 0
        burst.value = 0
    }

    const go = () => {
        if (disabled || going.current) return
        if (reduced) return onPress()
        going.current = true
        press.value = withSequence(
            withTiming(0.94, { duration: 80 }),
            withSpring(1.04, { damping: 7, stiffness: 320 }),
            withSpring(1, { damping: 12, stiffness: 220 }),
        )
        wave.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) })
        swap.value = withDelay(120, withTiming(1, { duration: 240, easing: Easing.out(Easing.back(1.6)) }))
        launch.value = withDelay(60, withTiming(1, { duration: 320, easing: Easing.in(Easing.cubic) }))
        burst.value = withDelay(160, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad) }))
        timers.current.push(
            setTimeout(() => {
                onPress()
                // Back to rest for when the buyer comes back to this screen.
                timers.current.push(setTimeout(reset, 450))
            }, GO_MS),
        )
    }

    const onPressIn = (e: GestureResponderEvent) => {
        if (going.current) return
        setOrigin({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY })
    }

    const onLayout = (e: LayoutChangeEvent) => {
        const { width, height } = e.nativeEvent.layout
        setSize({ w: width, h: height })
    }

    // A circle big enough to cover the button from any touch point.
    const diameter = 2 * Math.hypot(Math.max(origin.x, size.w - origin.x), Math.max(origin.y, size.h - origin.y))

    const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }))
    const waveStyle = useAnimatedStyle(() => ({
        transform: [{ scale: wave.value }],
        opacity: wave.value === 0 ? 0 : 1,
    }))
    const labelStyle = useAnimatedStyle(() => ({
        opacity: 1 - swap.value,
        transform: [{ translateY: -14 * swap.value }],
    }))
    const checkStyle = useAnimatedStyle(() => ({
        opacity: swap.value,
        transform: [{ translateY: 14 * (1 - swap.value) }, { scale: interpolate(swap.value, [0, 1], [0.4, 1]) }],
    }))
    const arrowStyle = useAnimatedStyle(() => ({
        opacity: 1 - launch.value,
        transform: [{ translateX: 60 * launch.value }, { translateY: -60 * launch.value }, { rotate: `${launch.value * 25}deg` }],
    }))

    return (
        <View style={{ width: '100%' }}>
            <Animated.View style={[{ width: '100%', opacity: disabled ? 0.45 : 1 }, buttonStyle]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ disabled: !!disabled }}
                    disabled={disabled}
                    onPressIn={onPressIn}
                    onPress={go}
                    onLayout={onLayout}
                    className="h-[46px] w-full items-center justify-center overflow-hidden rounded bg-black"
                >
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            {
                                position: 'absolute',
                                width: diameter,
                                height: diameter,
                                borderRadius: diameter / 2,
                                left: origin.x - diameter / 2,
                                top: origin.y - diameter / 2,
                                backgroundColor: BLUE,
                            },
                            waveStyle,
                        ]}
                    />
                    <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, labelStyle]}>
                        <Text className="font-syne-bold text-sm text-white">{label}</Text>
                        <Animated.View style={arrowStyle}>
                            <ArrowUpRight size={16} color="#fff" />
                        </Animated.View>
                    </Animated.View>
                    <Animated.View pointerEvents="none" style={[{ position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8 }, checkStyle]}>
                        <Check size={18} color="#fff" strokeWidth={3} />
                        <Text className="font-syne-bold text-sm text-white">{doneLabel}</Text>
                    </Animated.View>
                </Pressable>
            </Animated.View>

            {/* Sparks fly out past the button's edges, so they sit outside its clipped box. */}
            <View pointerEvents="none" style={{ position: 'absolute', left: size.w / 2, top: size.h / 2 }}>
                {Array.from({ length: BURST_COUNT }, (_, i) => (
                    <Spark key={i} index={i} burst={burst} spreadX={size.w / 2 + 18} spreadY={size.h / 2 + 22} />
                ))}
            </View>
        </View>
    )
}

function Spark({ index, burst, spreadX, spreadY }: { index: number; burst: SharedValue<number>; spreadX: number; spreadY: number }) {
    const angle = (index / BURST_COUNT) * Math.PI * 2 + 0.3
    const dot = index % 3 === 0 ? 8 : 5
    const color = BURST_COLORS[index % BURST_COLORS.length]
    const style = useAnimatedStyle(() => {
        const t = burst.value
        return {
            opacity: t === 0 ? 0 : interpolate(t, [0, 0.2, 1], [0, 1, 0]),
            transform: [
                { translateX: Math.cos(angle) * spreadX * t },
                { translateY: Math.sin(angle) * spreadY * t },
                { scale: interpolate(t, [0, 0.3, 1], [0.2, 1.2, 0.4]) },
            ],
        }
    })
    return (
        <Animated.View
            style={[
                { position: 'absolute', width: dot, height: dot, borderRadius: dot / 2, marginLeft: -dot / 2, marginTop: -dot / 2, backgroundColor: color },
                style,
            ]}
        />
    )
}
