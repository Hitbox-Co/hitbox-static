import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { UserRound, X } from 'lucide-react-native'
import React from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useUserCollection } from '@/features/collections/api/getUserCollection'
import { DISCOVER_PLACEHOLDER_IMAGE } from '@/features/discover/utils/format'
import { useRecentPurchases } from '@/features/orders/api/getRecentPurchases'
import { useOwnedProductInfo } from '../api/getOwnedCategories'
import { useUser } from '../api/getProfile'

/** "12 Nov 2026". */
const storyDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What the card shows, whichever source it came from. */
interface Story {
    imageUrl: string | null
    name: string
    /** Green line above the title: "NEWEST BUY / KAZE". */
    kicker: string
    /** When it happened (the header's "Newest purchase · 12 Nov 2026"). */
    date: string
    line: string
    blurb: string
    /** The small green label at the bottom. */
    footer: string
    /** Your own purchase only: opens the order. */
    orderId?: string
}

/**
 * Purchase story — Figma P13 (a collector's newest item) and P15 (your own). A
 * dark, story-style full-screen card: who, when, the item, and where to go next.
 *
 * Your own story is what you BOUGHT in the last 24 hours
 * (`GET /orders/recent-purchases`: paid orders still standing, newest payment
 * first), with the real payment date and a way to the order. With nothing bought
 * in that window it says so. Another collector's story is the NEWEST item on
 * their shelf (`GET /collections/user/:id` is newest-first, and for a visitor only
 * public items come back): nothing records other people's orders, and the API
 * only knows when an item was CLAIMED, so that line reads "Claimed 12 Nov 2026".
 * The brand line is the artist (collections have no names there).
 *
 * `visitor` forces the other-collector version, for "how others see my profile".
 */
export default function PurchaseStoryScreen({ userId, visitor = false }: { userId?: string; visitor?: boolean }) {
    const isFocused = useIsFocused()
    const profile = useUser(userId)

    const p = profile.data
    const isSelf = !visitor && !!p?.viewer?.isSelf

    // Yours: bought in the last 24 hours. Others: their newest shared item.
    const recent = useRecentPurchases({ enabled: isSelf })
    const shelf = useUserCollection(userId, { limit: 50 }, { enabled: !profile.isLoading && !isSelf })
    const newest = shelf.data?.data[0]
    const info = useOwnedProductInfo(!isSelf && newest ? [newest.product.id] : [])
    const artist = newest ? info[newest.product.id]?.artistName : null

    const name = p?.fullName || (p?.handle ? `@${p.handle}` : 'Collector')
    const first = p?.fullName?.split(' ')[0] || p?.handle || 'this collector'
    const loading = profile.isLoading || (isSelf ? recent.isLoading : shelf.isLoading)
    const failed = isSelf && recent.isError

    const purchases = recent.data?.purchases ?? []
    const purchase = purchases[0]
    const hours = recent.data?.windowHours ?? 24

    let story: Story | null = null
    if (isSelf) {
        if (purchase) {
            story = {
                imageUrl: purchase.drop.imageUrl,
                name: purchase.drop.name,
                kicker: ['NEWEST BUY', purchase.drop.artistName?.toUpperCase()].filter(Boolean).join(' / '),
                date: purchase.paidAt,
                line: `Bought ${storyDate(purchase.paidAt)}${purchase.variantLabel ? ` · ${purchase.variantLabel}` : ''}`,
                blurb:
                    purchases.length > 1
                        ? `Your latest find, plus ${purchases.length - 1} more in the last ${hours} hours.`
                        : `Your latest find, bought in the last ${hours} hours.`,
                footer: purchase.statusLabel.toUpperCase(),
                orderId: purchase.orderId,
            }
        }
    } else if (newest) {
        story = {
            imageUrl: newest.product.imageUrl,
            name: newest.product.name,
            kicker: ['NEWEST BUY', artist?.toUpperCase()].filter(Boolean).join(' / '),
            date: newest.acquiredAt,
            line: `Claimed ${storyDate(newest.acquiredAt)} · Added to collection`,
            blurb: `A new addition to ${first}'s collection.`,
            footer: 'OWNED & AUTHENTICATED',
        }
    }

    return (
        <View style={{ flex: 1, backgroundColor: '#0c1b31' }}>
            {/* The item photo, blurred and tinted, fills the page behind the story. */}
            {!!story && (
                <>
                    <Image
                        source={{ uri: story.imageUrl ?? DISCOVER_PLACEHOLDER_IMAGE }}
                        blurRadius={60}
                        contentFit="cover"
                        style={StyleSheet.absoluteFill}
                    />
                    <LinearGradient
                        colors={['rgba(59,130,246,0.55)', 'rgba(15,23,42,0.25)', 'rgba(15,23,42,0.72)']}
                        style={StyleSheet.absoluteFill}
                    />
                </>
            )}
            <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1 }}>
                {isFocused && <StatusBar style="light" />}

                {/* Story progress */}
                <View className="mx-5 mt-2 h-[3px] overflow-hidden rounded-full bg-[#24344d]">
                    <View className="h-full w-[55%] rounded-full bg-[#4ade80]" />
                </View>

                {/* Who + close */}
                <View className="mx-5 mt-4 flex-row items-center justify-between">
                    <View className="flex-1 flex-row items-center gap-3">
                        {p?.avatarUrl ? (
                            <Image source={{ uri: p.avatarUrl }} style={{ width: 40, height: 40, borderRadius: 4, backgroundColor: '#1f2f4d' }} contentFit="cover" />
                        ) : (
                            <View className="h-10 w-10 items-center justify-center rounded bg-[#1f2f4d]">
                                <UserRound size={18} color="#94a3b8" />
                            </View>
                        )}
                        <View className="flex-1">
                            <Text numberOfLines={1} className="font-syne-bold text-[16px] text-white">
                                {isSelf ? 'You' : name} <Text className="text-white">✓</Text>
                            </Text>
                            <Text className="font-syne text-[10.5px] text-[#94a3b8]">
                                {story ? `Newest purchase · ${storyDate(story.date)}` : 'Newest purchase'}
                            </Text>
                        </View>
                    </View>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                        hitSlop={10}
                        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover' as never))}
                        className="size-9 items-center justify-center"
                    >
                        <X size={22} color="#ffffff" />
                    </TouchableOpacity>
                </View>

                {loading && (
                    <View className="mt-24 items-center">
                        <ActivityIndicator size="large" color="#4ade80" />
                    </View>
                )}

                {!loading && failed && (
                    <View className="mt-24 items-center gap-3 px-8">
                        <Text className="text-center font-syne-bold text-[18px] text-white">Couldn&apos;t load your purchases</Text>
                        <Text className="text-center font-syne text-[13px] leading-5 text-[#94a3b8]">Check your connection and try again.</Text>
                        <TouchableOpacity onPress={() => void recent.refetch()} className="mt-2 rounded bg-black px-6 py-3">
                            <Text className="font-syne-bold text-[13px] text-white">Retry</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {!loading && !failed && !story && (
                    <View className="mt-24 items-center gap-3 px-8">
                        <Text className="text-center font-syne-bold text-[18px] text-white">
                            {isSelf ? `No purchases in the last ${hours} hours` : 'No purchases to show yet'}
                        </Text>
                        <Text className="text-center font-syne text-[13px] leading-5 text-[#94a3b8]">
                            {isSelf
                                ? 'Buy a drop and it shows up here for a day.'
                                : `${first.charAt(0).toUpperCase()}${first.slice(1)} hasn't shared any items.`}
                        </Text>
                        <TouchableOpacity onPress={() => router.back()} className="mt-2 rounded bg-black px-6 py-3">
                            <Text className="font-syne-bold text-[13px] text-white">Go back</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {!!story && (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20, paddingBottom: 30, gap: 16 }}>
                        <Image
                            source={{ uri: story.imageUrl ?? DISCOVER_PLACEHOLDER_IMAGE }}
                            style={{ width: '100%', aspectRatio: 0.82, borderRadius: 4, backgroundColor: '#1f2f4d' }}
                            contentFit="cover"
                        />

                        <View className="gap-1.5">
                            <Text className="font-syne-bold text-[10px] tracking-[0.6px] text-[#4ade80]">{story.kicker}</Text>
                            <Text className="font-syne-bold text-[30px] leading-[34px] text-white">{story.name}</Text>
                            <Text className="font-syne text-[11px] text-[#94a3b8]">{story.line}</Text>
                            <Text className="mt-2 font-syne text-[13px] leading-[19px] text-[#cbd5e1]">{story.blurb}</Text>
                        </View>

                        {isSelf ? (
                            <>
                                {!!story.orderId && (
                                    <StoryButton
                                        label="View order details"
                                        onPress={() => router.push({ pathname: '/orders/[orderId]', params: { orderId: story.orderId } } as never)}
                                    />
                                )}
                                <StoryButton secondary label="Back to my profile" onPress={() => router.replace('/(tabs)/profile' as never)} />
                                <StoryButton secondary label="Open My Collections" onPress={() => router.replace('/(tabs)/collections' as never)} />
                            </>
                        ) : (
                            <>
                                <StoryButton
                                    label="View collector profile"
                                    onPress={() =>
                                        router.canGoBack()
                                            ? router.back()
                                            : router.replace({ pathname: '/collectors/[userId]', params: { userId: userId! } } as never)
                                    }
                                />
                                <StoryButton secondary label="Back to collectors" onPress={() => router.replace('/find-collectors' as never)} />
                            </>
                        )}

                        <Text className="font-syne-bold text-[9px] tracking-[0.8px] text-[#4ade80]">{story.footer}</Text>
                    </ScrollView>
                )}
            </SafeAreaView>
        </View>
    )
}

function StoryButton({ label, onPress, secondary = false }: { label: string; onPress: () => void; secondary?: boolean }) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={onPress}
            style={{ backgroundColor: secondary ? 'rgba(255,255,255,0.18)' : '#000000' }}
            className="h-[46px] justify-center rounded-[2px] px-3.5"
        >
            <Text className="font-syne-bold text-[13px] text-white">{label}</Text>
        </TouchableOpacity>
    )
}
