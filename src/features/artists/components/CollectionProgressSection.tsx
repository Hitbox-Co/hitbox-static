import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";

import { ArtistCollectionCard } from "@/features/collections/types/collection";
import { COLLECTION_PLACEHOLDER_IMAGE } from "@/features/collections/utils/mapCollectionItem";
import SectionTitle from "./SectionTitle";

/** Collections shown before "View All Collections". */
const PREVIEW = 2;

/**
 * "Collection progress" (Figma): one card per artist collection with the cover,
 * the name, "owned / total collected" and a bar. The numbers are YOURS
 * (`GET /collections/artist/:id`: released drops you hold a claimed unit of); a
 * guest gets the drop count and a prompt to sign in. A card opens the collection
 * page; "View All Collections" shows the rest.
 */
export const CollectionProgressSection = ({
    artistName,
    collections,
    signedIn,
}: {
    artistName: string;
    collections: ArtistCollectionCard[];
    signedIn: boolean;
}) => {
    const [showAll, setShowAll] = useState(false);
    if (collections.length === 0) return null;

    const shown = showAll ? collections : collections.slice(0, PREVIEW);

    return (
        <View className="gap-3 px-5">
            <SectionTitle title="Collection progress" subtitle={`Your journey with ${artistName}`} />

            {shown.map((c) => {
                const p = c.progress;
                const note = p?.complete
                    ? "Set complete."
                    : p
                      ? "Keep collecting to unlock more."
                      : signedIn
                        ? "Keep collecting to unlock more."
                        : "Sign in to track your progress.";
                return (
                    <TouchableOpacity
                        key={c.id}
                        accessibilityRole="button"
                        accessibilityLabel={p ? `${c.name}, ${p.owned} of ${p.total} collected` : c.name}
                        activeOpacity={0.85}
                        onPress={() => router.push({ pathname: "/collection/[collectionId]", params: { collectionId: c.id } } as never)}
                        className="gap-3 rounded-2xl bg-[#eff6ff] p-3"
                    >
                        <View className="flex-row gap-3">
                            <Image
                                source={{ uri: c.heroImageUrl ?? COLLECTION_PLACEHOLDER_IMAGE }}
                                style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: "#dbeafe" }}
                                contentFit="cover"
                            />
                            <View className="flex-1 justify-center gap-1.5">
                                <Text numberOfLines={1} className="font-orbitron text-[16px] text-[#111827]">{c.name}</Text>
                                <Text className="font-syne text-[12px] text-[#6b7280]">
                                    {p ? `${p.owned} / ${p.total} collected` : `${c.totalDrops} ${c.totalDrops === 1 ? "drop" : "drops"}`}
                                </Text>
                                {!!p && (
                                    <View className="h-[5px] overflow-hidden rounded-full bg-[#dbeafe]">
                                        <View className="h-full rounded-full bg-[#2563eb]" style={{ width: `${p.percentage}%` }} />
                                    </View>
                                )}
                            </View>
                        </View>
                        <Text className="font-syne text-[12px] text-[#6b7280]">{note}</Text>
                    </TouchableOpacity>
                );
            })}

            {collections.length > PREVIEW && (
                <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => setShowAll((v) => !v)} className="self-start">
                    <Text className="font-syne-bold text-[13px] text-[#2563eb]">{showAll ? "Show less" : "View All Collections →"}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};
