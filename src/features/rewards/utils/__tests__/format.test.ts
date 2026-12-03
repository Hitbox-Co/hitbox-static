/**
 * Unit tests for the exclusive-content formatters (Figma 01–07): the words on
 * the cards, the filter chips and the player clock.
 */
import {
    describeCounts,
    describeSet,
    filterCounts,
    formatClock,
    formatLength,
    formatUnlockedRelative,
    itemMeta,
    matchesFilter,
    overline,
    posterMeta,
    rewardCacheKey,
} from '../format'

describe('describeCounts', () => {
    it('lists non-zero kinds, singular and plural', () => {
        expect(describeCounts({ VIDEO: 1, AUDIO: 2, GIF: 0, IMAGE: 1 })).toBe('1 video · 2 tracks · 1 image')
    })
    it('is empty when nothing is counted', () => {
        expect(describeCounts({ VIDEO: 0, AUDIO: 0, GIF: 0, IMAGE: 0 })).toBe('')
    })
})

describe('formatUnlockedRelative', () => {
    // Local times, so the calendar-day maths is independent of the machine's zone.
    const now = new Date(2026, 5, 14, 9, 0)

    it('says Today for the same calendar day', () => {
        expect(formatUnlockedRelative(new Date(2026, 5, 14, 0, 5).toISOString(), now)).toBe('Today')
    })
    it('says Yesterday for the day before, even minutes ago', () => {
        expect(formatUnlockedRelative(new Date(2026, 5, 13, 23, 50).toISOString(), now)).toBe('Yesterday')
    })
    it('gives day and month this year', () => {
        expect(formatUnlockedRelative(new Date(2026, 5, 4, 12).toISOString(), now)).toBe('4 Jun')
    })
    it('adds the year for another year', () => {
        expect(formatUnlockedRelative(new Date(2025, 11, 31, 12).toISOString(), now)).toBe('31 Dec 2025')
    })
    it('treats a clock slightly ahead as Today', () => {
        expect(formatUnlockedRelative(new Date(2026, 5, 15, 1).toISOString(), now)).toBe('Today')
    })
    it('is empty for a bad date', () => {
        expect(formatUnlockedRelative('not a date', now)).toBe('')
    })
})

describe('overline / describeSet', () => {
    it('joins the present parts in capitals', () => {
        expect(overline('Ayan', 'Season One')).toBe('AYAN / SEASON ONE')
        expect(overline(null, 'Season One')).toBe('SEASON ONE')
    })
    it('spells small counts and keeps big ones as digits', () => {
        expect(describeSet(3)).toBe('Three drops. One complete story.')
        expect(describeSet(1)).toBe('One drop. One complete story.')
        expect(describeSet(12)).toBe('12 drops. One complete story.')
    })
})

describe('filters', () => {
    const items = [{ kind: 'VIDEO' }, { kind: 'AUDIO' }, { kind: 'GIF' }, { kind: 'IMAGE' }, { kind: null }] as const

    it('puts images and GIFs under Visuals', () => {
        expect(matchesFilter('GIF', 'VISUAL')).toBe(true)
        expect(matchesFilter('IMAGE', 'VISUAL')).toBe(true)
        expect(matchesFilter('VIDEO', 'VISUAL')).toBe(false)
    })
    it('counts an unknown type in All only', () => {
        expect(filterCounts([...items])).toEqual({ ALL: 5, VIDEO: 1, AUDIO: 1, VISUAL: 2 })
        expect(matchesFilter(null, 'ALL')).toBe(true)
        expect(matchesFilter(null, 'VIDEO')).toBe(false)
    })
})

describe('itemMeta', () => {
    const base = { fileName: 'film.mp4', mimeType: 'video/mp4', sizeBytes: 48 * 1024 * 1024 }

    it('shows the size for video, music and GIFs', () => {
        expect(itemMeta({ ...base, kind: 'VIDEO' })).toBe('Video · 48.0 MB')
        expect(itemMeta({ ...base, kind: 'AUDIO', fileName: 'a.mp3', sizeBytes: 3 * 1024 * 1024 })).toBe('Music · 3.0 MB')
    })
    it('shows the file type for images, JPEG as JPG', () => {
        expect(itemMeta({ kind: 'IMAGE', fileName: 'poster.jpeg', mimeType: 'image/jpeg', sizeBytes: 10 })).toBe('Image · JPG')
        expect(itemMeta({ kind: 'IMAGE', fileName: 'poster', mimeType: 'image/png', sizeBytes: 10 })).toBe('Image · PNG')
    })
    it('falls back to the label alone', () => {
        expect(itemMeta({ ...base, kind: 'VIDEO', sizeBytes: null })).toBe('Video')
        expect(itemMeta({ ...base, kind: null, sizeBytes: null })).toBe('File')
    })
})

describe('formatClock / formatLength', () => {
    it('formats minutes and hours', () => {
        expect(formatClock(258)).toBe('04:18')
        expect(formatClock(768.9)).toBe('12:48')
        expect(formatClock(3729)).toBe('1:02:09')
    })
    it('is 00:00 for unknown or negative', () => {
        expect(formatClock(NaN)).toBe('00:00')
        expect(formatClock(-3)).toBe('00:00')
    })
    it('spells the length, skipping zero parts', () => {
        expect(formatLength(768)).toBe('12 min 48 sec')
        expect(formatLength(600)).toBe('10 min')
        expect(formatLength(0)).toBe('')
    })
})

describe('posterMeta', () => {
    const poster = { fileName: 'poster.png', mimeType: 'image/png', sizeBytes: 8.4 * 1024 * 1024 }

    it('reads like the design: type · pixels · size', () => {
        expect(posterMeta(poster, { width: 2400, height: 3600 })).toBe('PNG · 2400 × 3600 · 8.4 MB')
    })

    it('leaves out the pixels until the image has loaded', () => {
        expect(posterMeta(poster, null)).toBe('PNG · 8.4 MB')
        expect(posterMeta(poster, { width: 0, height: 0 })).toBe('PNG · 8.4 MB')
    })

    it('leaves out an unknown size', () => {
        expect(posterMeta({ ...poster, sizeBytes: null }, { width: 10, height: 20 })).toBe('PNG · 10 × 20')
    })
})

describe('rewardCacheKey', () => {
    it('keys by the stored asset, not the signed link', () => {
        expect(rewardCacheKey({ assetId: 'a1' })).toBe('reward-asset-a1')
    })
})
