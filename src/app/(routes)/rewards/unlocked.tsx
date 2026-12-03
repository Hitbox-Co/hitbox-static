import { useLocalSearchParams } from "expo-router";
import React from "react";

import RewardUnlockedScreen from "@/features/rewards/screens/RewardUnlockedScreen";

/**
 * The first-unlock moment (`/rewards/unlocked?rewardId=`). A static segment, so
 * it wins over `/rewards/[rewardId]`.
 */
export default function RewardUnlockedRoute() {
    const { rewardId } = useLocalSearchParams<{ rewardId?: string }>();
    return <RewardUnlockedScreen rewardId={rewardId ? String(rewardId) : undefined} />;
}
