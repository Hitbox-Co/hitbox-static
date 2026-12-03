import { useLocalSearchParams } from "expo-router";
import React from "react";

import RewardItemScreen from "@/features/rewards/screens/RewardItemScreen";

/** One item of an unlocked reward — the video player, or the image / track view. */
export default function RewardItemRoute() {
    const { rewardId, itemId } = useLocalSearchParams<{ rewardId?: string; itemId?: string }>();
    return (
        <RewardItemScreen
            rewardId={rewardId ? String(rewardId) : undefined}
            itemId={itemId ? String(itemId) : undefined}
        />
    );
}
