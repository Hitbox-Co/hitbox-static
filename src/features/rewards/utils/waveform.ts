/**
 * Bar heights for the music player's waveform (Figma 08), 0.15–1.
 *
 * The API carries no audio analysis, so this is decorative: a stable pattern
 * seeded by the item's id — the same track always draws the same shape, and
 * two tracks look different. It still works as the seek bar: the played part
 * is coloured, and a tap jumps to that point.
 */
export function waveformBars(seed: string, count: number): number[] {
    // FNV-1a hash of the id → mulberry32 PRNG. Small, deterministic, no dependency.
    let h = 2166136261
    for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i)
        h = Math.imul(h, 16777619)
    }
    let state = h >>> 0
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0
        let t = state
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    return Array.from({ length: Math.max(0, count) }, () => 0.15 + next() * 0.85)
}
