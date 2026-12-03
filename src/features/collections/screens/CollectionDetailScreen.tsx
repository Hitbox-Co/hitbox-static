import { Image } from "expo-image";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import React, { useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

import { useRewardTeaser } from "@/features/rewards/api/getRewards";
import RewardPageShell, { DisplayTitle, Overline } from "@/features/rewards/components/RewardPageShell";
import RewardTeaserCard from "@/features/rewards/components/RewardTeaserCard";
import { describeSet, overline } from "@/features/rewards/utils/format";
import { ApiRequestError } from "@/lib/api";
import { useCollectionProgress } from "../api/getCollectionProgress";
import { COLLECTION_PLACEHOLDER_IMAGE } from "../utils/mapCollectionItem";

type Tab = "all" | "owned" | "missing";

/**
 * One artist collection. The top follows the exclusive-content design (Figma
 * 01 / 02 "Collection / Locked · Unlocked"): cover, "ARTIST / COLLECTION",
 * the name and a one-line story, then the reward card. Below it the set itself
 * (Figma C07): an "owned / total" card, All / Owned / Missing tabs and a
 * two-column grid where the drops you do not own yet are veiled.
 *
 * Real data, one call: `GET /collections/:collectionId/progress` — the collection's
 * own name, blurb and cover, my progress (owned of the released drops, where
 * "owned" means a claimed unit; paid but unclaimed does not count) and every drop
 * flagged `owned`. The tabs filter that list on the phone. A guest gets
 * `owned: null` and no progress, so the progress card and tabs are left out.
 *
 * When the collection has a reward its card already says "2 of 3 collected",
 * so the separate "owned / total" card is left out then, not shown twice.
 */
export default function CollectionDetailScreen({ collectionId }: { collectionId?: string }) {
  const [tab, setTab] = useState<Tab>("all");

  const { data, isLoading, isError, error, refetch } = useCollectionProgress(collectionId);
  // Same query (and cache entry) the reward card reads; here only to know whether it shows.
  const hasReward = !!useRewardTeaser(collectionId).data;

  const drops = data?.drops ?? [];
  const progress = data?.progress ?? null;
  const ownedDrops = drops.filter((d) => d.owned === true);
  const missingDrops = drops.filter((d) => d.owned === false);

  const count = drops.length;
  const owned = ownedDrops.length;
  const missing = missingDrops.length;
  const notFound = error instanceof ApiRequestError && error.status === 404;

  const title = data?.collection.name ?? "Collection";
  const artist = data?.collection.artist.name ?? null;
  const description = data?.collection.description?.trim() || null;
  const heroImage =
    data?.collection.heroImageUrl ?? ownedDrops[0]?.imageUrl ?? drops[0]?.imageUrl ?? COLLECTION_PLACEHOLDER_IMAGE;

  const shown = tab === "owned" ? ownedDrops : tab === "missing" ? missingDrops : drops;

  return (
    <RewardPageShell
      title="Collection"
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/collections" as never))}
    >
      {isLoading && <ActivityIndicator size="small" color="#2563eb" />}

      {isError && (
        <View className="items-center gap-3 py-4">
          <Text className="font-syne text-[13px] text-[#6b7280]">
            {notFound ? "This collection isn't available." : "Couldn't load this collection."}
          </Text>
          <TouchableOpacity
            onPress={() => (notFound ? router.back() : refetch())}
            className="rounded-[30px] bg-[#111827] px-5 py-2"
          >
            <Text className="font-syne-bold text-[13px] text-white">{notFound ? "Go Back" : "Retry"}</Text>
          </TouchableOpacity>
        </View>
      )}

      {!!data && (
        <>
          {/* Cover + name (Figma 01 / 02) */}
          <View className="gap-4">
            <Image
              source={{ uri: heroImage }}
              accessibilityIgnoresInvertColors
              style={{ width: "100%", height: 144, borderRadius: 4, backgroundColor: "#1f2f4d" }}
              contentFit="cover"
            />
            <View className="gap-1.5">
              <Overline>{overline(artist, title)}</Overline>
              <DisplayTitle size={26}>{title}</DisplayTitle>
              <Text className="font-syne text-[12px] leading-[18px] text-[#6b7280]">{description ?? describeSet(count)}</Text>
            </View>
          </View>

          {/* The exclusive reward this collection unlocks. Hidden when there is none. */}
          <RewardTeaserCard collectionId={collectionId} />

          {/* Progress — only when no reward card is already saying it */}
          {!!progress && !hasReward && (
            <View className="gap-2 rounded-lg border border-[#e5e7eb] bg-white p-4">
              <View className="flex-row items-center justify-between">
                <Text className="font-syne-bold text-[20px] text-[#111827]">{progress.owned} / {progress.total} owned</Text>
                <Text className="font-syne-bold text-[13px] text-[#111827]">{progress.percentage}%</Text>
              </View>
              <View className="h-[6px] overflow-hidden rounded-full bg-[#e5e7eb]">
                <View className="h-full rounded-full bg-black" style={{ width: `${progress.percentage}%` }} />
              </View>
              <Text className="font-syne text-[11px] text-[#6b7280]">
                {progress.complete ? "You own every drop in this collection." : `${progress.missing} more to complete the set.`}
              </Text>
            </View>
          )}

          {!progress && (
            <Text className="font-syne text-[12px] leading-[18px] text-[#6b7280]">Sign in to see which of these you own.</Text>
          )}

          {/* Tabs */}
          {!!progress && (
            <View className="flex-row gap-2">
              {(
                [
                  { id: "all", label: `All ${count}` },
                  { id: "owned", label: `Owned ${owned}` },
                  { id: "missing", label: `Missing ${missing}` },
                ] as { id: Tab; label: string }[]
              ).map((t) => {
                const active = t.id === tab;
                return (
                  <TouchableOpacity
                    key={t.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    activeOpacity={0.85}
                    onPress={() => setTab(t.id)}
                    className={`h-9 flex-1 items-center justify-center rounded ${active ? "bg-black" : "bg-[#eef2f7]"}`}
                  >
                    <Text className={`font-syne-semibold text-[11.5px] ${active ? "text-white" : "text-[#374151]"}`}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Grid */}
          {shown.length === 0 ? (
            <Text className="py-6 text-center font-syne text-[13px] text-[#6b7280]">
              {tab === "owned"
                ? "You don't own any drop in this collection yet."
                : tab === "missing"
                  ? "Nothing missing — the set is complete."
                  : "No drops in this collection yet."}
            </Text>
          ) : (
            <View className="flex-row flex-wrap justify-between gap-y-3">
              {shown.map((d) => {
                const status = d.owned === true ? "owned" : d.owned === false ? "not owned yet" : null;
                return (
                  <TouchableOpacity
                    key={d.id}
                    accessibilityRole="button"
                    accessibilityLabel={status ? `${d.name}, ${status}` : d.name}
                    activeOpacity={0.85}
                    onPress={() => router.push({ pathname: "/collectible/[productId]", params: { productId: d.id, collectionId } } as never)}
                    style={{ width: "48.5%" }}
                    className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white"
                  >
                    <View>
                      <Image
                        source={{ uri: d.imageUrl ?? COLLECTION_PLACEHOLDER_IMAGE }}
                        style={{ width: "100%", aspectRatio: 1.15, backgroundColor: "#e5e7eb" }}
                        contentFit="cover"
                      />
                      {/* Not owned yet: the picture is veiled, not removed */}
                      {d.owned === false && <View className="absolute inset-0 bg-[#eef2f7]/60" />}
                    </View>
                    <View className="gap-0.5 p-2.5">
                      <Text numberOfLines={1} className="font-syne-bold text-[12px] text-[#111827]">{d.name}</Text>
                      {status !== null && (
                        <View className="flex-row items-center gap-1">
                          {d.owned === true && <Check size={11} color="#111827" />}
                          <Text className={`font-syne-semibold text-[10px] ${d.owned === true ? "text-[#111827]" : "text-[#6b7280]"}`}>
                            {d.owned === true ? "Owned" : "Not owned yet"}
                          </Text>
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {!!progress &&
            (tab === "missing" ? (
              <View className="gap-1 rounded bg-[#eef2f7] p-4">
                <Text className="font-syne-bold text-[16px] text-[#111827]">
                  {missing > 0 ? "Your next great find is waiting" : "Set complete"}
                </Text>
                <Text className="font-syne text-[12px] leading-[18px] text-[#6b7280]">
                  {missing > 0
                    ? `Explore the ${missing} ${missing === 1 ? "product" : "products"} you're missing and get closer to completing ${title}.`
                    : `You own every drop in ${title}.`}
                </Text>
              </View>
            ) : (
              <View className="gap-1 rounded bg-[#eef2f7] p-4">
                <Text className="font-syne-bold text-[14px] text-[#111827]">Your authenticated finds</Text>
                <Text className="font-syne text-[12px] leading-[18px] text-[#6b7280]">
                  {`These ${owned} ${owned === 1 ? "product is" : "products are"} part of your public collection when your profile is public and the item is set to public.`}
                </Text>
              </View>
            ))}
        </>
      )}
    </RewardPageShell>
  );
}
