import { router } from 'expo-router'
import { ChevronRight } from 'lucide-react-native'
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'

import { useRewardTeaser } from '../api/getRewards'
import { overline } from '../utils/format'
import RewardPageShell, { DisplayTitle, Overline } from './RewardPageShell'
import RewardTeaserCard from './RewardTeaserCard'

/**
 * Access lost (Figma 11) — a reward that was yours answered 403
 * `CONTENT_REWARD_LOCKED`: a claim of one of its drops was revoked (refund,
 * lost dispute) and the set is incomplete again. Access comes back by itself
 * once the set is complete; nothing is deleted.
 *
 * In the app a reward id is only reachable after it was unlocked, so a 403 on
 * it means "lost". The card below is the collection's own teaser in its
 * "No longer unlocked" state, listing what is missing.
 */
export default function RewardAccessLost({ collectionId }: { collectionId: string }) {
    const teaser = useRewardTeaser(collectionId).data
    const missing = teaser?.progress.missing ?? []

    const hint =
        missing.length === 1
            ? `Already own ${missing[0].name}? Tap it to claim again.`
            : 'Already own the missing drops? Tap them to claim again.'

    return (
        <RewardPageShell title="Exclusive reward">
            <View className="gap-2">
                {!!teaser && <Overline>{overline(teaser.collection.artist.name, teaser.collection.name)}</Overline>}
                <DisplayTitle>{'Your reward is\non pause.'}</DisplayTitle>
                <Text className="font-syne text-[13px] leading-5 text-[#6b7280]">
                    A refund changed your collection. Your reward is no longer unlocked, but it&apos;ll be here when your
                    set is complete again.
                </Text>
            </View>

            <RewardTeaserCard collectionId={collectionId} lost />

            <View className="gap-3">
                <TouchableOpacity
                    accessibilityRole="button"
                    activeOpacity={0.85}
                    onPress={() =>
                        router.replace({ pathname: '/collection/[collectionId]', params: { collectionId } } as never)
                    }
                    className="h-[46px] flex-row items-center justify-between rounded-[4px] bg-[#111827] px-4"
                >
                    <Text className="font-syne-bold text-[13px] text-white">View collection</Text>
                    <ChevronRight size={18} color="#fff" />
                </TouchableOpacity>
                <Text className="font-syne text-[11px] leading-[16px] text-[#6b7280]">{hint}</Text>
            </View>
        </RewardPageShell>
    )
}
