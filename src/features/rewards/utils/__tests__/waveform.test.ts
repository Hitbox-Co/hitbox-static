/**
 * The music player's decorative waveform (Figma 08): it must draw the same
 * shape for a track every time, and a different one for another track.
 */
import { waveformBars } from '../waveform'

describe('waveformBars', () => {
    it('returns `count` heights between 0.15 and 1', () => {
        const bars = waveformBars('item-1', 58)
        expect(bars).toHaveLength(58)
        for (const h of bars) {
            expect(h).toBeGreaterThanOrEqual(0.15)
            expect(h).toBeLessThanOrEqual(1)
        }
    })

    it('is stable per id and differs between ids', () => {
        expect(waveformBars('item-1', 20)).toEqual(waveformBars('item-1', 20))
        expect(waveformBars('item-1', 20)).not.toEqual(waveformBars('item-2', 20))
    })

    it('handles a zero or negative count', () => {
        expect(waveformBars('x', 0)).toEqual([])
        expect(waveformBars('x', -3)).toEqual([])
    })
})
