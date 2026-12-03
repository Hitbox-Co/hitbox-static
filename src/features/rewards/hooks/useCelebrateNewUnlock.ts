import { useAuth } from '@clerk/clerk-expo'
import { router, useIsFocused } from 'expo-router'
import { useEffect } from 'react'

import { useRewards } from '../api/getRewards'
import { rewardMemory } from '../store/rewardMemory'

/** Only an unlock this fresh is "the one this claim just caused". */
const RECENT_MS = 15 * 60 * 1000
/** Let the claim's own "It's officially yours" moment land first. */
const DELAY_MS = 2500

/**
 * After a successful claim: if that claim completed a set, open the
 * first-unlock screen (Figma 12) once.
 *
 * The API has no unlock event — its docs say to refresh `GET /rewards` after a
 * `CLAIMED` result — so this refetches the list and looks for a reward that
 * unlocked in the last few minutes and that this phone has never shown as
 * unlocked: not celebrated, and not SEEN either. The second check matters
 * because a collection page's teaser can complete a set on its own and say
 * "Unlocked!" there; a later, unrelated claim must not celebrate it again.
 */
export function useCelebrateNewUnlock() {
    const isFocused = useIsFocused()
    const { userId } = useAuth()
    const { data, refetch } = useRewards()

    // The list may be cached from before the claim; ask again now.
    useEffect(() => {
        refetch()
    }, [refetch])

    useEffect(() => {
        if (!isFocused || !userId || !data?.length) return
        const memory = rewardMemory(userId)
        let cancelled = false
        let timer: ReturnType<typeof setTimeout> | undefined

        Promise.all([memory.celebrated(), memory.seenUnlocked()]).then(([done, seen]) => {
            const now = Date.now()
            const fresh = data.find(
                (r) => !done.includes(r.id) && !seen.includes(r.id) && now - Date.parse(r.unlockedAt) < RECENT_MS,
            )
            if (!fresh || cancelled) return
            timer = setTimeout(() => {
                memory.markCelebrated(fresh.id)
                router.push({ pathname: '/rewards/unlocked', params: { rewardId: fresh.id } } as never)
            }, DELAY_MS)
        })

        return () => {
            cancelled = true
            if (timer) clearTimeout(timer)
        }
    }, [isFocused, userId, data])
}
