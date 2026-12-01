import { useAuth } from '@clerk/clerk-expo'
import { useQueries } from '@tanstack/react-query'

import { REWARD_ROUTES, rewardKeys } from '@/features/rewards/api/routes'
import { RewardTeaser } from '@/features/rewards/types/reward'
import { ApiRequestError, useApi } from '@/lib/api'

/**
 * The reward each of these collections unlocks, with MY progress toward it —
 * `GET /rewards/collections/:collectionId` once per collection (needs a session).
 * It shares the `rewardKeys.teaser` cache with the collection page. A 404 means the
 * collection has no live reward, so it is simply left out.
 *
 * ⚠️ That GET can WRITE: a complete set that is not yet unlocked is unlocked by
 * the call itself.
 */
export function useArtistRewards(collectionIds: string[]) {
    const api = useApi()
    const { isSignedIn } = useAuth()

    const results = useQueries({
        queries: collectionIds.map((id) => ({
            queryKey: rewardKeys.teaser(id),
            queryFn: () => api.get<RewardTeaser>(REWARD_ROUTES.teaser(id)),
            enabled: !!isSignedIn,
            retry: (count: number, err: unknown) =>
                !(err instanceof ApiRequestError && err.status >= 400 && err.status < 500) && count < 2,
            staleTime: 1000 * 20,
        })),
    })

    return {
        teasers: results.flatMap((r) => (r.data ? [r.data] : [])),
        /** False for a guest, or while any reward is still loading. */
        settled: !!isSignedIn && results.every((r) => !r.isLoading),
    }
}
