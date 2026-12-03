import { useAuth } from '@clerk/clerk-expo'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { rewardMemory } from '../store/rewardMemory'

const seenKey = (userId: string | null | undefined) => ['rewards', 'memory', 'seenUnlocked', userId ?? null] as const

/** Reward ids this phone has seen unlocked for the signed-in user (see `rewardMemory`). */
export function useSeenUnlocked() {
    const { userId } = useAuth()
    return useQuery({
        queryKey: seenKey(userId),
        queryFn: () => rewardMemory(userId).seenUnlocked(),
        staleTime: Infinity,
    })
}

/**
 * Remember these rewards as unlocked, so losing one later reads "No longer
 * unlocked" rather than plain "locked". Call it wherever unlocked rewards are
 * on screen; repeats are no-ops.
 */
export function useRememberUnlocked(ids: string[]) {
    const { userId } = useAuth()
    const queryClient = useQueryClient()
    const joined = ids.join(',')

    useEffect(() => {
        if (!joined || !userId) return
        rewardMemory(userId)
            .rememberUnlocked(joined.split(','))
            .then(() => queryClient.invalidateQueries({ queryKey: seenKey(userId) }))
    }, [joined, userId, queryClient])
}
