import * as Linking from 'expo-linking'
import { router } from 'expo-router'
import { Bell, ChevronLeft, Share2 } from 'lucide-react-native'
import React from 'react'
import { Share, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

/** A white round button over the cover (Figma: back, bell, share). */
function CircleButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={label}
            activeOpacity={0.85}
            onPress={onPress}
            className="size-10 items-center justify-center rounded-full border border-[#dbeafe] bg-white"
        >
            {children}
        </TouchableOpacity>
    )
}

/**
 * The buttons floating over the cover: back on the left, notifications and share
 * on the right. Share sends the artist's name and a link into the app (the same
 * `Linking.createURL` rule as product shares: no hardcoded scheme).
 */
export default function Header({ artistId, name }: { artistId?: string; name?: string }) {
    const share = async () => {
        const link = artistId ? Linking.createURL(`/artists/${artistId}`) : null
        const message = [name ? `${name} on HitBox` : 'An artist on HitBox', link].filter(Boolean).join('\n')
        try {
            await Share.share({ message })
        } catch {
            // The sheet could not open; nothing to undo.
        }
    }

    return (
        <SafeAreaView edges={['top']} className="absolute left-0 right-0 top-0 z-10">
            <View className="flex-row items-center justify-between px-4 pt-2">
                <CircleButton
                    label="Back"
                    onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover' as never))}
                >
                    <ChevronLeft size={22} color="#111827" />
                </CircleButton>

                <View className="flex-row gap-3">
                    <CircleButton label="Notifications" onPress={() => router.push('/notifications' as never)}>
                        <Bell size={19} color="#111827" />
                    </CircleButton>
                    <CircleButton label="Share artist" onPress={share}>
                        <Share2 size={19} color="#111827" />
                    </CircleButton>
                </View>
            </View>
        </SafeAreaView>
    )
}
