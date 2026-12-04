import { useLocalSearchParams } from "expo-router";
import React from "react";

import RefundScreen from "@/features/payments/screens/RefundScreen";

/** Request a refund / return an item. `lineId`: the order line (multi-item orders). */
export default function OrderRefundRoute() {
    const { orderId, lineId } = useLocalSearchParams<{ orderId?: string; lineId?: string }>();
    return <RefundScreen orderId={orderId ? String(orderId) : undefined} lineId={lineId ? String(lineId) : undefined} />;
}
