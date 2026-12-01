import { Image } from 'expo-image';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { COLLECTION_PLACEHOLDER_IMAGE } from '@/features/collections/utils/mapCollectionItem';
import { RewardTeaser } from '@/features/rewards/types/reward';
import SectionTitle from './SectionTitle';

/**
 * "Rewards & experiences" (Figma): a sideways row of the rewards this artist's
 * collections unlock, each with your progress toward it. Left out when no
 * collection has a live reward. A card opens its collection page.
 */
export default function RewardsSection({ teasers }: { teasers: RewardTeaser[] }) {
    if (teasers.length === 0) return null;

    return (
        <View className="gap-3">
            <View className="px-5">
                <SectionTitle title="Rewards & experiences" subtitle="More than collecting" />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
                {teasers.map((t) => {
                    const { collected, required } = t.progress;
                    const pct = required > 0 ? Math.min(100, Math.round((collected / required) * 100)) : 0;
                    return (
                        <TouchableOpacity
                            key={t.reward.id}
                            accessibilityRole="button"
                            accessibilityLabel={`${t.reward.name}, ${collected} of ${required} to unlock`}
                            activeOpacity={0.85}
                            onPress={() => router.push({ pathname: '/collection/[collectionId]', params: { collectionId: t.collection.id } } as never)}
                            style={{ width: 232 }}
                            className="overflow-hidden rounded-2xl bg-[#eff6ff]"
                        >
                            <View>
                                <Image
                                    source={{ uri: t.collection.heroImageUrl ?? COLLECTION_PLACEHOLDER_IMAGE }}
                                    style={{ width: '100%', height: 118, backgroundColor: '#dbeafe' }}
                                    contentFit="cover"
                                />
                                <View className="absolute bottom-2.5 left-2.5 rounded-md bg-white px-2.5 py-1">
                                    <Text className="font-syne-bold text-[10px] tracking-[0.4px] text-[#2563eb]">REWARD</Text>
                                </View>
                            </View>
                            <View className="gap-1.5 p-3">
                                <Text numberOfLines={1} className="font-orbitron text-[16px] text-[#111827]">{t.reward.name}</Text>
                                <Text className="font-syne text-[12px] text-[#6b7280]">
                                    {t.unlocked ? 'Unlocked' : `${collected} / ${required} to unlock`}
                                </Text>
                                <View className="h-[5px] overflow-hidden rounded-full bg-[#dbeafe]">
                                    <View className="h-full rounded-full bg-[#2563eb]" style={{ width: `${t.unlocked ? 100 : pct}%` }} />
                                </View>
                            </View>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
}
