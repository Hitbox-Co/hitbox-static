import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import { DISCOVER_PLACEHOLDER_IMAGE } from '@/features/discover/utils/format';
import PriceText from '@/features/market/components/PriceText';
import { formatCategory } from '@/features/products/utils/format';
import { ProductCategory } from '@/lib/api';
import { ArtistRelease } from '../api/getArtistReleases';
import SectionTitle from './SectionTitle';

/** Releases shown before "View all". */
const PREVIEW = 4;
/** A drop published within this many days gets the NEW tag. */
const NEW_DAYS = 30;

/** "LIMITED_EDITION" → "Limited edition". */
const sentence = (value: string) => {
    const words = value.replace(/_/g, ' ').toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
};

const isNew = (publishedAt: string | null) =>
    !!publishedAt && Date.now() - new Date(publishedAt).getTime() < NEW_DAYS * 24 * 60 * 60 * 1000;

/**
 * "Latest releases" (Figma): the artist's newest drops in a two-column grid, with
 * a NEW tag on recent ones, the category and rarity, and the price. Four first;
 * "View all" shows the rest of the twelve that were read. A card opens the drop.
 */
export default function LatestReleases({ artistName, releases }: { artistName: string; releases: ArtistRelease[] }) {
    const [showAll, setShowAll] = useState(false);
    if (releases.length === 0) return null;

    const shown = showAll ? releases : releases.slice(0, PREVIEW);

    return (
        <View className="gap-3 px-5">
            <SectionTitle
                title="Latest releases"
                subtitle={`Fresh from ${artistName}'s studio`}
                action={releases.length > PREVIEW ? { label: showAll ? 'Show less' : 'View all →', onPress: () => setShowAll((v) => !v) } : undefined}
            />
            <View className="flex-row flex-wrap justify-between gap-y-3">
                {shown.map((r) => {
                    const line = [r.category ? formatCategory(r.category as ProductCategory) : null, r.rarity ? sentence(r.rarity) : null]
                        .filter(Boolean)
                        .join(' · ');
                    return (
                        <TouchableOpacity
                            key={r.id}
                            accessibilityRole="button"
                            accessibilityLabel={r.name}
                            activeOpacity={0.85}
                            onPress={() => router.push({ pathname: '/discover/[productId]', params: { productId: r.id } })}
                            style={{ width: '48.5%' }}
                            className="overflow-hidden rounded-2xl bg-[#eff6ff]"
                        >
                            <View>
                                <Image
                                    source={{ uri: r.imageUrl ?? DISCOVER_PLACEHOLDER_IMAGE }}
                                    style={{ width: '100%', aspectRatio: 1.05, backgroundColor: '#dbeafe' }}
                                    contentFit="cover"
                                />
                                {isNew(r.publishedAt) && (
                                    <View className="absolute left-2 top-2 rounded-md bg-white px-2 py-1">
                                        <Text className="font-syne-bold text-[9px] tracking-[0.4px] text-[#2563eb]">NEW</Text>
                                    </View>
                                )}
                            </View>
                            <View className="gap-1 p-3">
                                <Text numberOfLines={1} className="font-orbitron text-[14px] text-[#111827]">{r.name}</Text>
                                {!!line && <Text numberOfLines={1} className="font-syne text-[10.5px] text-[#6b7280]">{line}</Text>}
                                <PriceText price={r.price} className="font-syne-bold text-[14px] text-[#111827]" />
                            </View>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}
