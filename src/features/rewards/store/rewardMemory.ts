import * as SecureStore from 'expo-secure-store'

/**
 * What this phone remembers about rewards, for two things the API cannot say:
 *
 *  - SEEN unlocked: a reward that reads "locked" now but was unlocked before
 *    was LOST (a refund revoked a claim — Figma 11). The API answers the same
 *    `unlocked: false` / 403 for "never had it" and "lost it".
 *  - CELEBRATED: the first-unlock screen (Figma 12) shows once per reward.
 *
 * Kept per signed-in user (the key carries the Clerk id), so a second account
 * on the same phone never inherits the first one's "lost" or "celebrated".
 *
 * Device-local and best effort: a new phone starts empty, so it can miss a
 * "lost" (shows plain "locked") or celebrate once more — never anything worse.
 * Kept small because SecureStore values should stay under ~2 KB.
 */
const SEEN = 'hitbox.rewards.seenUnlocked'
const CELEBRATED = 'hitbox.rewards.celebrated'
/** 40 uuids ≈ 1.6 KB. Newest first, so the oldest fall off. */
const MAX_IDS = 40

/** SecureStore keys allow only letters, digits, ".", "-" and "_". */
const keyFor = (base: string, userId: string) => `${base}.${userId.replace(/[^\w.-]/g, '_')}`

async function read(key: string): Promise<string[]> {
    try {
        const raw = await SecureStore.getItemAsync(key)
        const value: unknown = raw ? JSON.parse(raw) : []
        return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
    } catch {
        return []
    }
}

async function write(key: string, ids: string[]): Promise<void> {
    const current = await read(key)
    if (ids.every((id) => current.includes(id))) return
    const next = [...new Set([...ids, ...current])].slice(0, MAX_IDS)
    try {
        await SecureStore.setItemAsync(key, JSON.stringify(next))
    } catch {
        // Memory is a nicety; failing to write it must never break a screen.
    }
}

/** Writes to one key run one after another — two at once would each read the old list and one would be lost. */
const pending = new Map<string, Promise<void>>()
function add(key: string, ids: string[]): Promise<void> {
    const run = (pending.get(key) ?? Promise.resolve()).then(() => write(key, ids))
    pending.set(key, run)
    return run
}

/** The memory of one signed-in user; signed out, it remembers nothing. */
export function rewardMemory(userId: string | null | undefined) {
    if (!userId) {
        return {
            seenUnlocked: async (): Promise<string[]> => [],
            rememberUnlocked: async (_ids: string[]) => {},
            celebrated: async (): Promise<string[]> => [],
            markCelebrated: async (_id: string) => {},
        }
    }
    const seen = keyFor(SEEN, userId)
    const celebrated = keyFor(CELEBRATED, userId)
    return {
        seenUnlocked: () => read(seen),
        rememberUnlocked: (ids: string[]) => add(seen, ids),
        celebrated: () => read(celebrated),
        markCelebrated: (id: string) => add(celebrated, [id]),
    }
}
