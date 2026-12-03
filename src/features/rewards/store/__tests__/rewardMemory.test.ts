/**
 * rewardMemory: what the phone remembers per user ("lost" detection, first
 * unlock shown once). SecureStore is replaced by an in-memory map.
 */
const mockStore = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
    getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => {
        if (!/^[\w.-]+$/.test(k)) throw new Error(`invalid key ${k}`)
        mockStore.set(k, v)
    }),
}))

import { rewardMemory } from '../rewardMemory'

beforeEach(() => mockStore.clear())

describe('rewardMemory', () => {
    it('keeps each user separate', async () => {
        await rewardMemory('user_A').rememberUnlocked(['r1'])
        expect(await rewardMemory('user_A').seenUnlocked()).toEqual(['r1'])
        expect(await rewardMemory('user_B').seenUnlocked()).toEqual([])
    })

    it('does not lose a write when two run at once', async () => {
        const memory = rewardMemory('user_A')
        await Promise.all([memory.rememberUnlocked(['r1']), memory.rememberUnlocked(['r2'])])
        expect((await memory.seenUnlocked()).sort()).toEqual(['r1', 'r2'])
    })

    it('remembers nothing while signed out', async () => {
        await rewardMemory(null).markCelebrated('r1')
        expect(await rewardMemory(null).celebrated()).toEqual([])
        expect(mockStore.size).toBe(0)
    })

    it('makes a valid SecureStore key from any id', async () => {
        await rewardMemory('user:with/odd chars').markCelebrated('r1')
        expect(await rewardMemory('user:with/odd chars').celebrated()).toEqual(['r1'])
    })

    it('keeps only the newest 40', async () => {
        const memory = rewardMemory('user_A')
        for (let i = 0; i < 45; i++) await memory.rememberUnlocked([`r${i}`])
        const seen = await memory.seenUnlocked()
        expect(seen).toHaveLength(40)
        expect(seen[0]).toBe('r44')
        expect(seen).not.toContain('r0')
    })
})
