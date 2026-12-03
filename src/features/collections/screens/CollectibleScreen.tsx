import { Image } from "expo-image";
import { router } from "expo-router";
import { ScanLine } from "lucide-react-native";
import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

import { useMe } from "@/features/profile/api/getProfile";
import { useOwnedProductInfo } from "@/features/profile/api/getOwnedCategories";
import { useProduct } from "@/features/products/api/getProduct";
import { useRewardTeaser } from "@/features/rewards/api/getRewards";
import RewardPageShell, { DisplayTitle, Overline } from "@/features/rewards/components/RewardPageShell";
import RewardTeaserCard from "@/features/rewards/components/RewardTeaserCard";
import { overline } from "@/features/rewards/utils/format";
import { useCollectionProgress } from "../api/getCollectionProgress";
import { useAllMyItems, useCollectionTotal } from "../api/getCollectionProducts";
import { COLLECTION_PLACEHOLDER_IMAGE } from "../utils/mapCollectionItem";

/** "31 Oct 2026". */
const claimDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * One drop, in the context of its collection. The top follows the
 * exclusive-content design (Figma 03 / 04 "Drop / Locked · Unlocked"): cover,
 * "ARTIST / COLLECTION", the name, "Drop 03 of 03 · Limited edition" and the
 * collection's reward card. Below it, what the drop means for you (Figma C09
 * owned / C10 not owned yet):
 *
 *  - OWNED: "✓ OWNED & VERIFIED", when it was claimed with NFC, by whom, and
 *    its edition ("Edition 042 / 100"), then View collection / View my profile.
 *  - NOT OWNED YET: how far the collection is ("4 / 8 owned · one of 4
 *    missing") and Find in marketplace / Back to missing products.
 *
 * Owned or not is decided by your shelf. The drop's place in the set ("Drop 03
 * of 03") comes from `GET /collections/:id/progress`, in release order; until
 * that answers, the line falls back to the rarity.
 */
export default function CollectibleScreen({ productId, collectionId: hint }: { productId?: string; collectionId?: string }) {
  const { data: product, isLoading, isError, refetch } = useProduct(productId);
  const { data: me } = useMe();
  const { items: mine } = useAllMyItems();

  // The collection comes from the link when we arrived from a collection page,
  // otherwise from the drop itself.
  const collectionId = hint ?? product?.collectionId ?? undefined;
  const total = useCollectionTotal(collectionId);
  const teaser = useRewardTeaser(collectionId).data;
  const set = useCollectionProgress(collectionId).data;
  const infoById = useOwnedProductInfo(mine.map((i) => i.product.id));

  // Copies of this drop on my shelf (newest first, as the API returns them).
  const copies = mine.filter((i) => i.product.id === productId);
  const owned = copies[0];

  // How many drops of this collection I own (two copies count once).
  const ownedInCollection = new Set(
    mine.filter((i) => collectionId && infoById[i.product.id]?.collectionId === collectionId).map((i) => i.product.id),
  ).size;
  const count = Math.max(total ?? ownedInCollection, ownedInCollection);
  const missing = Math.max(0, count - ownedInCollection);

  const artist = product?.artistName ?? set?.collection.artist.name ?? teaser?.collection.artist.name ?? null;
  const setName = set?.collection.name ?? teaser?.collection.name ?? null;
  const collectionName = setName ?? (artist ? `${artist} collection` : "this collection");

  const image = product?.images?.[0]?.url ?? COLLECTION_PLACEHOLDER_IMAGE;
  const ownerName = me?.fullName || (me?.handle ? `@${me.handle}` : "you");

  const edition =
    owned && product?.totalSupply
      ? `Edition ${String(owned.sku.serialNumber).padStart(3, "0")} / ${String(product.totalSupply).padStart(3, "0")}`
      : owned
        ? `Edition #${owned.sku.serialNumber}`
        : null;

  // "Drop 03 of 03 · Limited edition" — position in release order, when the set has answered.
  const position = set ? set.drops.findIndex((d) => d.id === productId) : -1;
  const placeLine =
    position >= 0
      ? [`Drop ${pad2(position + 1)} of ${pad2(set!.drops.length)}`, product?.totalSupply ? "Limited edition" : null]
          .filter(Boolean)
          .join(" · ")
      : product?.rarity
        ? product.rarity.replace(/_/g, " ")
        : null;

  const goCollection = () =>
    collectionId && router.push({ pathname: "/collection/[collectionId]", params: { collectionId } } as never);

  return (
    <RewardPageShell
      title="Drop detail"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/collections" as never))}
    >
      {isLoading && (
        <View className="mt-16 items-center">
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      )}

      {(isError || (!isLoading && !product)) && (
        <View className="mt-10 items-center gap-3 px-6">
          <Text className="text-center font-syne text-sm leading-5 text-[#6b7280]">Couldn&apos;t load this drop.</Text>
          <TouchableOpacity onPress={() => refetch()} className="rounded-[30px] bg-[#111827] px-5 py-2">
            <Text className="font-syne-bold text-[13px] text-white">Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {product && (
        <>
          {/* Cover + name (Figma 03 / 04) */}
          <View className="gap-4">
            <View className="overflow-hidden rounded-[4px] bg-[#e5e7eb]">
              <Image
                source={{ uri: image }}
                accessibilityIgnoresInvertColors
                style={{ width: "100%", height: 180 }}
                contentFit="cover"
              />
              {owned ? (
                <View className="absolute left-3 top-3 rounded bg-[#0b1b36] px-2.5 py-1.5">
                  <Text className="font-syne-bold text-[9px] tracking-[0.5px] text-[#4ade80]">✓ OWNED &amp; VERIFIED</Text>
                </View>
              ) : (
                <View className="absolute left-3 top-3 rounded border border-[#e5e7eb] bg-white px-2.5 py-1.5">
                  <Text className="font-syne-bold text-[9px] tracking-[0.5px] text-[#111827]">NOT OWNED YET</Text>
                </View>
              )}
            </View>

            <View className="gap-1.5">
              {!!(artist || setName) && <Overline>{overline(artist, setName)}</Overline>}
              <DisplayTitle size={26}>{product.name}</DisplayTitle>
              {!!placeLine && <Text className="font-syne text-[12px] text-[#6b7280]">{placeLine}</Text>}
            </View>
          </View>

          {/* The exclusive reward this drop's collection unlocks. Hidden when there is none. */}
          {!!collectionId && <RewardTeaserCard collectionId={collectionId} />}

          {/* What it means for you */}
          {owned ? (
            <View className="gap-2 rounded-lg border border-[#e5e7eb] bg-white p-4">
              <View className="flex-row items-center gap-2.5">
                <ScanLine size={18} color="#111827" />
                <Text className="font-syne-bold text-[14px] text-[#111827]">Claimed with NFC</Text>
              </View>
              {!!edition && <Text className="font-syne-semibold text-[12px] text-[#111827]">{edition}</Text>}
              <Text className="font-syne text-[11px] text-[#6b7280]">
                {`${claimDate(owned.acquiredAt)} · Owned by ${ownerName}`}
              </Text>
              <Text className="font-syne text-[11px] text-[#6b7280]">Authenticity linked to your collection.</Text>
            </View>
          ) : (
            <View className="gap-2 rounded-lg border border-[#e5e7eb] bg-white p-4">
              <View className="flex-row items-center gap-2.5">
                <ScanLine size={18} color="#111827" />
                <Text className="flex-1 font-syne-bold text-[14px] text-[#111827]">
                  {collectionId ? `One step closer to a full ${setName ?? "set"}` : "Not in your collection yet"}
                </Text>
              </View>
              {collectionId ? (
                <Text className="font-syne text-[11px] text-[#6b7280]">
                  {`${ownedInCollection} / ${count} owned · This is one of ${missing} missing ${missing === 1 ? "product" : "products"}.`}
                </Text>
              ) : null}
              <Text className="font-syne text-[11px] text-[#6b7280]">Discover availability in the marketplace.</Text>
            </View>
          )}

          {/* Actions */}
          {owned ? (
            <View className="gap-3">
              {!!collectionId && (
                <TouchableOpacity
                  accessibilityRole="button"
                  activeOpacity={0.85}
                  onPress={goCollection}
                  className="h-[46px] justify-center rounded-[2px] bg-black px-3.5"
                >
                  <Text numberOfLines={1} className="font-syne-bold text-[13px] text-white">{`View ${setName ?? "collection"}${setName ? " collection" : ""}`}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => router.push("/(tabs)/profile" as never)}
                className="h-[46px] justify-center rounded-[2px] border-[1.5px] border-[#111827] bg-white px-3.5"
              >
                <Text className="font-syne-bold text-[13px] text-[#111827]">View my profile</Text>
              </TouchableOpacity>
              <Text className="font-syne text-[11px] leading-[17px] text-[#6b7280]">Your owned products appear on your public Profile.</Text>
            </View>
          ) : (
            <View className="gap-3">
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: "/marketplace/[tourId]", params: { tourId: product.id } } as never)}
                className="h-[46px] justify-center rounded-[2px] bg-black px-3.5"
              >
                <Text className="font-syne-bold text-[13px] text-white">Find in marketplace</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => (router.canGoBack() ? router.back() : goCollection())}
                className="h-[46px] justify-center rounded-[2px] border-[1.5px] border-[#111827] bg-white px-3.5"
              >
                <Text className="font-syne-bold text-[13px] text-[#111827]">Back to missing products</Text>
              </TouchableOpacity>
              <Text className="font-syne text-[11px] leading-[17px] text-[#6b7280]">Not shown on your Profile until you own it.</Text>
            </View>
          )}
        </>
      )}
    </RewardPageShell>
  );
}
