import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
    type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

// The native splash (app.json → expo-splash-screen) is this colour with the
// white mark at `imageWidth: 76`. HitBoxLogo-white is the same mark with the
// same margins, so drawn 76 wide on this colour the first frame is identical to
// the native splash and the hand-off cannot be seen.
const NATIVE_BG = '#010101';
const APP_BG = '#f6f9fc';
const BLUE = '#2563eb';

const LOGO_W = 76;
const LOGO_H = (LOGO_W * 393) / 384;
const GLOW = 230;
// The burst's glow, relative to the burst (logo-glow.png's halo fills ~82% of its square).
const CORONA = 1.5;

// Light streaks the camera flies through. Blues from deep to pale plus white;
// never purple.
const STREAK_COLORS = ['#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe', '#ffffff'];
const STREAK_COUNT = 36;

type Streak = { x: number; width: number; color: string; delay: number; spread: number };

// Fixed pseudo-random layout (same every launch): streaks start inside the
// mark's width, so they read as the logo coming apart into light.
const STREAKS: Streak[] = (() => {
    let seed = 7;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    return Array.from({ length: STREAK_COUNT }, () => {
        const r = rand();
        return {
            x: (rand() - 0.5) * LOGO_W * 1.1,
            width: 1.5 + Math.pow(r, 2) * 9,
            color: STREAK_COLORS[Math.floor(rand() * STREAK_COLORS.length)],
            delay: rand() * 0.22,
            spread: 26 + rand() * 30,
        };
    });
})();

// Timeline, in ms from mount: hold, the mark swells, the camera dives through
// it into the streaks, and the light floods to the app background (~1.5 s).
// The exit fade then waits for the app, so the intro never ends before auth is
// ready and never runs past it by more than the fade.
const T = {
    hold: 150,
    swellMs: 600,
    dive: 700,
    diveMs: 950,
    flood: 1080,
    floodMs: 430,
    exitMs: 380,
    breatheMs: 1600,
};

function span(v: number, start: number, length: number) {
    'worklet';
    return Math.min(1, Math.max(0, (v - start) / length));
}
function easeInOutCubic(t: number) {
    'worklet';
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

type Props = {
    /** Clerk has restored the session and the fonts are in: the app can show. */
    ready: boolean;
    /** The overlay has faded out; unmount it. */
    onFinish: () => void;
};

/**
 * Cold-start intro, drawn over the root navigator. It picks up the native
 * splash exactly, the mark swells with a blue glow, then the camera dives
 * through it: the cube rushes past and comes apart into streaks of blue light
 * that fly outwards, and the light floods into the app's background. It then
 * fades into whatever the navigator rendered underneath (Discover, register,
 * or a deep link's screen).
 *
 * Tap to skip. Reduced motion gets a plain cross-fade.
 */
export function LaunchAnimation({ ready, onFinish }: Props) {
    const reduced = useReducedMotion();
    const { width, height } = useWindowDimensions();
    const streakH = Math.ceil(height * 1.4);
    const burst = Math.ceil(Math.hypot(width, height)) + 8;

    const [animDone, setAnimDone] = React.useState(false);
    const exiting = animDone && ready;

    // iOS and web show no image on their native splash, so the mark fades in
    // there instead of popping; Android's native splash already shows it.
    const appear = useSharedValue(Platform.OS === 'android' ? 1 : 0);
    const swell = useSharedValue(0);
    const dive = useSharedValue(0);
    const flood = useSharedValue(0);
    const rest = useSharedValue(0);
    const breathe = useSharedValue(0);
    const exit = useSharedValue(0);
    const cover = useSharedValue(1);

    React.useEffect(() => {
        if (reduced) {
            appear.set(1);
            flood.set(1);
            rest.set(1);
            cover.set(
                withDelay(
                    120,
                    withTiming(0, { duration: 280 }, (finished) => {
                        if (finished) scheduleOnRN(setAnimDone, true);
                    }),
                ),
            );
            return;
        }

        appear.set(withTiming(1, { duration: 160 }));
        swell.set(withDelay(T.hold, withTiming(1, { duration: T.swellMs, easing: Easing.inOut(Easing.cubic) })));
        dive.set(withDelay(T.dive, withTiming(1, { duration: T.diveMs, easing: Easing.linear })));
        flood.set(
            withDelay(
                T.flood,
                withTiming(1, { duration: T.floodMs, easing: Easing.in(Easing.cubic) }, (finished) => {
                    if (finished) scheduleOnRN(setAnimDone, true);
                }),
            ),
        );
        // Mount-only: the timeline runs once; the shared values are stable refs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // The intro is over but Clerk is still restoring the session (slow network):
    // bring the mark back, breathing, rather than sit on a blank screen.
    React.useEffect(() => {
        if (!animDone || ready) return;
        rest.set(withTiming(1, { duration: 400 }));
        if (!reduced) {
            breathe.set(withRepeat(withTiming(1, { duration: T.breatheMs, easing: Easing.linear }), -1, false));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [animDone, ready, reduced]);

    React.useEffect(() => {
        if (!exiting) return;
        exit.set(
            withTiming(1, { duration: T.exitMs, easing: Easing.inOut(Easing.cubic) }, (finished) => {
                if (finished) scheduleOnRN(onFinish);
            }),
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [exiting]);

    const skip = () => {
        if (animDone) return;
        for (const v of [appear, swell, dive, flood, cover]) cancelAnimation(v);
        const quick = { duration: 200, easing: Easing.out(Easing.cubic) };
        appear.set(1);
        swell.set(1);
        dive.set(withTiming(1, quick));
        flood.set(withTiming(1, quick));
        cover.set(withTiming(0, quick));
        setAnimDone(true);
    };

    const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));

    // The mark swells a little, then rushes at the camera and is gone.
    const logoStyle = useAnimatedStyle(() => {
        const d = dive.get();
        return {
            opacity: appear.get() * (1 - span(d, 0.18, 0.3)),
            transform: [{ scale: (1 + 0.18 * swell.get()) * (1 + 26 * d * d * d) }],
        };
    });

    const glowStyle = useAnimatedStyle(() => {
        const d = dive.get();
        return {
            opacity: 0.75 * swell.get() * (1 - span(d, 0.1, 0.35)),
            transform: [{ scale: 0.7 + 0.3 * swell.get() + 4 * d * d }],
        };
    });

    // A disc rather than a fade: a fade over black passes through grey, while
    // a burst takes each pixel straight from the streaks to the light.
    const floodStyle = useAnimatedStyle(() => ({ transform: [{ scale: flood.get() }] }));

    const restStyle = useAnimatedStyle(() => {
        const b = breathe.get();
        return {
            opacity: rest.get(),
            transform: [{ scale: 1 + 0.04 * Math.sin(b * Math.PI * 2) }],
        };
    });

    const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));

    return (
        <Animated.View
            style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: reduced ? APP_BG : NATIVE_BG }, overlayStyle]}
            pointerEvents={exiting ? 'none' : 'auto'}
            accessibilityViewIsModal
        >
            <Pressable
                style={styles.center}
                onPress={skip}
                accessibilityRole="button"
                accessibilityLabel="HitBox"
                accessibilityHint="Skips the intro"
            >
                {!reduced && (
                    <View style={styles.origin} pointerEvents="none">
                        {STREAKS.map((streak, i) => (
                            <StreakBar key={i} streak={streak} height={streakH} dive={dive} />
                        ))}
                    </View>
                )}

                <Animated.View style={[styles.glow, glowStyle]} pointerEvents="none">
                    <Image source={require('@/assets/images/logo-glow.png')} style={styles.fill} contentFit="contain" />
                </Animated.View>

                <Animated.View style={[styles.logo, logoStyle]} pointerEvents="none">
                    <Image source={require('@/assets/images/HitBoxLogo-white.png')} style={styles.fill} contentFit="contain" />
                </Animated.View>

                {/* The light the camera flies into: the app's own background. */}
                <View style={styles.origin} pointerEvents="none">
                    {/* A blue corona that leads the burst's edge, so it reads as light, not a shape. */}
                    <Animated.View
                        style={[
                            styles.streak,
                            {
                                width: burst * CORONA,
                                height: burst * CORONA,
                                left: (-burst * CORONA) / 2,
                                top: (-burst * CORONA) / 2,
                            },
                            floodStyle,
                        ]}
                    >
                        <Image source={require('@/assets/images/logo-glow.png')} style={styles.fill} contentFit="fill" />
                    </Animated.View>
                    <Animated.View
                        style={[
                            styles.flood,
                            { width: burst, height: burst, borderRadius: burst / 2, left: -burst / 2, top: -burst / 2 },
                            floodStyle,
                        ]}
                    />
                </View>

                {/* Only seen while waiting on the app (or under reduced motion). */}
                <Animated.View style={[styles.rest, restStyle]} pointerEvents="none">
                    <Image source={require('@/assets/images/HitBoxLogo-dark.png')} style={styles.logo} contentFit="contain" />
                    {reduced && animDone && !ready && <ActivityIndicator color={BLUE} style={styles.spinner} />}
                </Animated.View>

                {/* Reduced motion: a still copy of the native splash that simply fades away. */}
                {reduced && (
                    <Animated.View style={[StyleSheet.absoluteFill, styles.center, styles.cover, coverStyle]} pointerEvents="none">
                        <Image source={require('@/assets/images/HitBoxLogo-white.png')} style={styles.logo} contentFit="contain" />
                    </Animated.View>
                )}
            </Pressable>
        </Animated.View>
    );
}

/**
 * One streak of light. It starts as a sliver the height of the mark inside it,
 * then stretches past the screen edges and flies outwards, widening as it
 * nears the camera, which is what sells the dive.
 */
function StreakBar({ streak, height, dive }: { streak: Streak; height: number; dive: SharedValue<number> }) {
    const style = useAnimatedStyle(() => {
        const t = span(dive.get(), 0.08 + streak.delay, 0.62);
        const near = t * t;
        return {
            opacity: t <= 0 ? 0 : Math.min(1, t * 6) * (1 - span(t, 0.7, 0.3)),
            transform: [
                { translateX: streak.x * (1 + streak.spread * near) },
                { scaleX: 1 + 10 * near },
                { scaleY: LOGO_H / height + (1 - LOGO_H / height) * Math.min(1, t * 1.6) },
            ],
        };
    });
    return (
        <Animated.View
            style={[
                styles.streak,
                { width: streak.width, height, left: -streak.width / 2, top: -height / 2 },
                style,
            ]}
        >
            <LinearGradient
                colors={[`${streak.color}00`, streak.color, streak.color, `${streak.color}00`]}
                locations={[0, 0.3, 0.7, 1]}
                style={styles.fill}
            />
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        zIndex: 1000,
        elevation: 1000,
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fill: {
        width: '100%',
        height: '100%',
    },
    // A zero-size point at the screen centre that the streaks are laid out from.
    origin: {
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: 0,
        height: 0,
    },
    // Laid out from `origin`; also used by the burst's corona.
    streak: {
        position: 'absolute',
    },
    logo: {
        width: LOGO_W,
        height: LOGO_H,
    },
    glow: {
        position: 'absolute',
        width: GLOW,
        height: GLOW,
    },
    flood: {
        position: 'absolute',
        backgroundColor: APP_BG,
    },
    rest: {
        position: 'absolute',
        alignItems: 'center',
    },
    spinner: {
        position: 'absolute',
        top: LOGO_H + 28,
    },
    cover: {
        backgroundColor: NATIVE_BG,
    },
});
