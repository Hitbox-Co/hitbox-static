import { Image } from 'expo-image';
import { router, useSegments } from 'expo-router';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

import PriceText from '@/features/market/components/PriceText';
import { SuggestedProduct } from '../api/getSuggestedProducts';
import { PRODUCT_PLACEHOLDER_IMAGE } from '../utils/format';

const CARD_WIDTH = 150;

/**
 * "You may also like" at the foot of the drop detail: a sideways row of drops
 * from `useSuggestedProducts`. Renders nothing when there are none.
 *
 * A card opens the detail route of the tab this screen is in: the screen is
 * mounted under both Discover and Marketplace, and pushing the other tab's route
 * would switch tabs (see the route comments).
 */
export default function SuggestedProducts({ items }: { items: SuggestedProduct[] }) {
    const segments = useSegments() as string[];
    const inMarketplace = segments.includes('marketplace');

    if (items.length === 0) return null;

    const open = (id: string) =>
        inMarketplace
            ? router.push({ pathname: '/marketplace/[tourId]', params: { tourId: id } })
            : router.push({ pathname: '/discover/[productId]', params: { productId: id } });

    return (
        <View className="gap-3">
            <View className="flex-row items-center gap-2">
                <Text className="flex-1 font-orbitron text-base text-[#111827]">You may also like</Text>
                <Text className="font-orbitron text-[9px] text-[#3b82f6]">{'//'}</Text>
            </View>
            {/* -mx-5 / paddingHorizontal: the row runs to the screen edges while
                its first card lines up with the content above. */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="-mx-5 grow-0"
                contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
            >
                {items.map((item) => (
                    <TouchableOpacity
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={item.name}
                        activeOpacity={0.85}
                        onPress={() => open(item.id)}
                        style={{ width: CARD_WIDTH }}
                        className="overflow-hidden rounded-2xl bg-[#eff6ff]"
                    >
                        <Image
                            source={{ uri: item.imageUrl ?? PRODUCT_PLACEHOLDER_IMAGE }}
                            style={{ width: CARD_WIDTH, height: CARD_WIDTH, backgroundColor: '#dbeafe' }}
                            contentFit="cover"
                        />
                        <View className="gap-1 p-3">
                            <Text numberOfLines={1} className="font-orbitron text-[13px] text-[#111827]">
                                {item.name}
                            </Text>
                            {!!item.typeName && (
                                <Text numberOfLines={1} className="font-syne text-[10.5px] text-[#6b7280]">
                                    {item.typeName}
                                </Text>
                            )}
                            <PriceText price={item.price} className="font-syne-bold text-[13px] text-[#111827]" />
                        </View>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );
}
