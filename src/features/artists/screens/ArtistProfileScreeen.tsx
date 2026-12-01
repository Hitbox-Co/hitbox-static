import { useAuth } from '@clerk/clerk-expo';
import { router, useLocalSearchParams } from 'expo-router';
import { Search, UserRound } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { useArtistCollections } from '@/features/collections/api/getArtistCollections';
import { ApiRequestError } from '@/lib/api';
import { useArtistIdentity } from '../api/getArtist';
import { useArtistReleases } from '../api/getArtistReleases';
import { useArtistRewards } from '../api/getArtistRewards';
import ArtistStats from '../components/ArtistStats';
import { CollectionProgressSection } from '../components/CollectionProgressSection';
import Header from '../components/Header';
import LatestReleases from '../components/LatestReleases';
import ProfileSection from '../components/ProfileSection';
import RewardsSection from '../components/RewardsSection';

/**
 * An artist's page — Figma "Artist profile" (light). Real data, from four reads:
 *  - who they are (name, handle, avatar, cover, drop count): Discover's creators;
 *  - their collections with YOUR progress: `GET /collections/artist/:id`;
 *  - the rewards those collections unlock: `GET /rewards/collections/:id` (signed in);
 *  - their newest drops: `GET /products?artistId=&sort=newest`.
 * There is no public bio, genre, social link, follower count, experience or event
 * data, so those parts of the frame are left out, and their stat tiles show "—".
 */
export default function ArtistProfileScreen() {
    const { artistId: rawId } = useLocalSearchParams<{ artistId?: string | string[] }>();
    const artistId = typeof rawId === 'string' ? rawId : undefined;
    const { isSignedIn } = useAuth();

    const identity = useArtistIdentity(artistId);
    const collections = useArtistCollections(artistId);
    const releases = useArtistReleases(artistId, 12);
    const cards = collections.data?.items ?? [];
    const rewards = useArtistRewards(cards.map((c) => c.id));

    // Discover's creators carry the avatar and cover; the collections call is the fallback for the name.
    const creator = identity.data;
    const name = creator?.name ?? collections.data?.artist.name ?? null;
    const handle = creator?.slug ?? collections.data?.artist.slug ?? null;

    const loading = !!artistId && !name && (identity.isLoading || collections.isLoading);
    const notFound = collections.error instanceof ApiRequestError && collections.error.status === 404;

    if (!name) {
        return (
            <View className="flex-1 bg-white">
                <View className="h-[70px]">
                    <Header artistId={artistId} />
                </View>
                {loading ? (
                    <View className="mt-24 items-center">
                        <ActivityIndicator size="large" color="#2563eb" />
                    </View>
                ) : (
                    <View className="mt-16 items-center gap-3 px-6">
                        <UserRound size={36} color="#9ca3af" />
                        <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">
                            {notFound || !artistId ? "This artist isn't available." : "Couldn't load this artist."}
                        </Text>
                        <TouchableOpacity
                            onPress={() => {
                                if (notFound || !artistId) router.back();
                                else {
                                    void identity.refetch();
                                    void collections.refetch();
                                }
                            }}
                            className="rounded-[30px] bg-[#111827] px-5 py-2"
                        >
                            <Text className="font-syne-bold text-[13px] text-white">{notFound || !artistId ? 'Go Back' : 'Retry'}</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        );
    }

    return (
        <ScrollView className="flex-1 bg-white" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 128, gap: 28 }}>
            <ProfileSection
                artistId={artistId}
                name={name}
                handle={handle}
                avatarUrl={creator?.avatarUrl ?? null}
                coverUrl={creator?.coverUrl ?? null}
                dropCount={creator?.dropCount ?? releases.total ?? null}
            />

            <ArtistStats
                collections={collections.data ? cards.length : null}
                products={creator?.dropCount ?? releases.total}
                rewards={rewards.settled ? rewards.teasers.length : null}
                experiences={null}
                events={null}
            />

            <CollectionProgressSection artistName={name} collections={cards} signedIn={!!isSignedIn} />

            <RewardsSection teasers={rewards.teasers} />

            <LatestReleases artistName={name} releases={releases.items} />

            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Explore more artists"
                activeOpacity={0.85}
                onPress={() => router.push('/(tabs)/discover/creators' as never)}
                className="mx-5 h-[52px] flex-row items-center rounded-xl bg-[#eff6ff] px-4"
            >
                <Search size={18} color="#2563eb" />
                <Text className="flex-1 pr-[18px] text-center font-syne-bold text-[14px] text-[#2563eb]">Explore more artists</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}
