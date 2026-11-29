import { useLocalSearchParams } from "expo-router";
import React from "react";

import PurchaseStoryScreen from "@/features/profile/screens/PurchaseStoryScreen";

/**
 * A purchase story, full screen: your own (what you bought in the last 24 hours)
 * or a collector's newest shared item. `?visitor=1` shows your own profile the way
 * others see it.
 */
export default function PurchaseStoryRoute() {
    const { userId, visitor } = useLocalSearchParams<{ userId?: string; visitor?: string }>();
    return <PurchaseStoryScreen userId={userId ? String(userId) : undefined} visitor={visitor === "1"} />;
}
