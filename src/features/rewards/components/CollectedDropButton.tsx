import { router } from 'expo-router'
import { Check } from 'lucide-react-native'
import React from 'react'
import { Text, TouchableOpacity } from 'react-native'

import { useCollectionProgress } from '@/features/collections/api/getCollectionProgress'

/**
 * "View collected drop ✓" (Figma 04): on a drop's store page, once you hold a
 * claimed unit of it, a way to the copy you own — the Drop detail page, which
 * shows the edition, when it was claimed and the collection's reward.
 *
 * Ownership is the `owned` flag from `GET /collections/:id/progress` (a claimed
 * unit; paid but unclaimed does not count — the same rule the reward uses). It
 * renders nothing for a guest, a drop outside a collection, or one you do not own.
 */
export default function CollectedDropButton({
    productId,
    collectionId,
}: {
    productId: string
    collectionId: string | null | undefined
}) {
    const set = useCollectionProgress(collectionId ?? undefined).data
    const owned = set?.drops.find((d) => d.id === productId)?.owned === true
    if (!owned || !collectionId) return null

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="View collected drop"
            activeOpacity={0.85}
            onPress={() =>
                router.push({ pathname: '/collectible/[productId]', params: { productId, collectionId } } as never)
            }
            className="h-[46px] flex-row items-center justify-between rounded-[4px] border border-[#bfdbfe] bg-[#eff6ff] px-4"
        >
            <Text className="font-syne-bold text-[13px] text-[#2563eb]">View collected drop</Text>
            <Check size={18} color="#2563eb" />
        </TouchableOpacity>
    )
}
