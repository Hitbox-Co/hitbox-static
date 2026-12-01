import { useAuth } from '@clerk/clerk-expo';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { UserRound, Verified } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';

import { followErrorMessage, useFollowArtist, useIsFollowingArtist } from '@/features/follows/api/follows';
import { isUuid } from '@/features/follows/api/routes';
import Header from './Header';

/**
 * The top of an artist's page (Figma "Artist profile"): the cover with back, bell
 * and share floating on it, the round avatar overlapping it, the name with the
 * verified tick, the @handle, and a full-width Follow button.
 *
 * Only what the API gives is shown: name, handle, avatar, cover and the drop
 * count. There is no public bio, genre, social link or follower count, so those
 * parts of the frame are left out rather than filled with sample text. Follow is
 * real (`POST` / `DELETE /follows/artists/:id`).
 */
export default function ProfileSection({
    artistId,
    name,
    handle,
    avatarUrl,
    coverUrl,
    dropCount,
}: {
    /** The artist's id (from Discover's creators / drop cards): drives the real Follow button. */
    artistId?: string;
    name: string;
    /** The artist's slug, without "@". */
    handle: string | null;
    avatarUrl: string | null;
    coverUrl: string | null;
    dropCount: number | null;
}) {
    const { isSignedIn } = useAuth();
    const isFollowing = useIsFollowingArtist(artistId);
    const followArtist = useFollowArtist();
    // Optimistic: follow/unfollow is idempotent, so the button flips at once.
    const [pending, setPending] = useState<boolean | null>(null);
    const on = pending ?? isFollowing === true;

    const onFollowPress = () => {
        if (!isUuid(artistId)) return;
        if (!isSignedIn) {
            Alert.alert('Sign in to follow', 'Sign in to follow artists.', [
                { text: 'Not now', style: 'cancel' },
                { text: 'Sign in', onPress: () => router.push('/(auth)/register' as never) },
            ]);
            return;
        }
        const next = !on;
        setPending(next);
        followArtist.mutate(
            { artistId, follow: next },
            {
                onSettled: () => setPending(null),
                onError: (err) => Alert.alert("Couldn't update", followErrorMessage(err)),
            },
        );
    };

    return (
        <View className="w-full bg-white">
            {/* Cover, with the floating buttons */}
            <View className="h-[210px] w-full bg-[#dbeafe]">
                {!!coverUrl && <Image source={{ uri: coverUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />}
                <Header artistId={artistId} name={name} />
            </View>

            <View className="gap-3 px-5">
                {/* Avatar overlaps the cover; the drop count sits beside it */}
                <View className="-mt-12 flex-row items-end gap-4">
                    {avatarUrl ? (
                        <Image
                            source={{ uri: avatarUrl }}
                            style={{ width: 96, height: 96, borderRadius: 48, borderWidth: 4, borderColor: '#ffffff', backgroundColor: '#eff6ff' }}
                            contentFit="cover"
                        />
                    ) : (
                        <View className="size-24 items-center justify-center rounded-full border-4 border-white bg-[#eff6ff]">
                            <UserRound size={36} color="#2563eb" />
                        </View>
                    )}
                    {dropCount != null && (
                        <Text className="pb-2 font-syne text-[12px] text-[#6b7280]">
                            {dropCount} {dropCount === 1 ? 'drop' : 'drops'}
                        </Text>
                    )}
                </View>

                <View className="gap-1">
                    <View className="flex-row items-center gap-2">
                        <Text numberOfLines={2} className="shrink font-orbitron text-[28px] leading-[34px] text-[#111827]">{name}</Text>
                        <Verified size={22} color="white" fill="#2563eb" />
                    </View>
                    {!!handle && <Text numberOfLines={1} className="font-syne-semibold text-[13px] text-[#2563eb]">@{handle}</Text>}
                </View>

                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={on ? `Unfollow ${name}` : `Follow ${name}`}
                    onPress={onFollowPress}
                    disabled={followArtist.isPending || !isUuid(artistId)}
                    className="h-[46px] items-center justify-center rounded-lg bg-[#2563eb]"
                >
                    <Text className="font-syne-bold text-[14px] text-white">{on ? 'Following ✓' : '+ Follow'}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}
