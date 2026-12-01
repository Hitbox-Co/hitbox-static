import { Calendar, Gift, LayoutGrid, ShoppingBag, Sparkles } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';

/** A count, or "—" where nothing public says (Figma shows the dash too). */
type Stat = number | null | undefined;

/**
 * The five tiles under the follow button (Figma "Artist profile"): Collections,
 * Products, Rewards, Experiences, Events. A tile shows "—" when there is no real
 * number behind it; nothing is made up.
 */
export default function ArtistStats({
    collections,
    products,
    rewards,
    experiences,
    events,
}: {
    collections: Stat;
    products: Stat;
    rewards: Stat;
    experiences: Stat;
    events: Stat;
}) {
    const tiles = [
        { label: 'Collections', value: collections, Icon: LayoutGrid },
        { label: 'Products', value: products, Icon: ShoppingBag },
        { label: 'Rewards', value: rewards, Icon: Gift },
        { label: 'Experiences', value: experiences, Icon: Sparkles },
        { label: 'Events', value: events, Icon: Calendar },
    ];

    return (
        <View className="flex-row gap-2 px-5">
            {tiles.map(({ label, value, Icon }) => (
                <View
                    key={label}
                    accessibilityLabel={`${label}: ${value ?? 'not available'}`}
                    className="flex-1 items-center gap-1 rounded-xl bg-[#eff6ff] px-1 py-3"
                >
                    <Icon size={18} color="#2563eb" />
                    <Text className="font-orbitron text-[15px] text-[#111827]">
                        {value == null ? '—' : String(value).padStart(2, '0')}
                    </Text>
                    <Text numberOfLines={1} className="font-syne text-[9px] text-[#6b7280]">{label}</Text>
                </View>
            ))}
        </View>
    );
}
