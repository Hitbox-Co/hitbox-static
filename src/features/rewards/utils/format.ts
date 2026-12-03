import { ItemCounts, RewardItem, RewardItemKind } from '../types/reward'

const WORDS: Record<RewardItemKind, [string, string]> = {
    VIDEO: ['video', 'videos'],
    AUDIO: ['track', 'tracks'],
    GIF: ['GIF', 'GIFs'],
    IMAGE: ['image', 'images'],
}

/** "1 video · 1 track · 2 images" — skips zero counts. */
export function describeCounts(counts: ItemCounts): string {
    return (['VIDEO', 'AUDIO', 'GIF', 'IMAGE'] as RewardItemKind[])
        .filter((k) => counts[k] > 0)
        .map((k) => `${counts[k]} ${WORDS[k][counts[k] === 1 ? 0 : 1]}`)
        .join(' · ')
}

export function formatBytes(bytes: number | null): string | null {
    if (bytes == null) return null
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}

const DAY_MS = 86_400_000

/**
 * When a reward opened, the way the cards say it (Figma 05): "Today",
 * "Yesterday", "12 Jun", and the year only when it is not this year. Days are
 * counted between calendar dates on the phone, not 24-hour spans, so something
 * unlocked at 23:50 reads "Yesterday" ten minutes later.
 */
export function formatUnlockedRelative(iso: string, now: Date = new Date()): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
    const days = Math.round((startOf(now) - startOf(d)) / DAY_MS)
    if (days <= 0) return 'Today'
    if (days === 1) return 'Yesterday'
    return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    })
}

/** The blue line above a title: "AYAN / SEASON ONE". */
export function overline(...parts: (string | null | undefined)[]): string {
    return parts.filter(Boolean).join(' / ').toUpperCase()
}

const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/** "Three drops. One complete story." — the collection subtitle when it has no description of its own. */
export function describeSet(drops: number): string {
    const n = NUMBER_WORDS[drops] ?? String(drops)
    return `${n} ${drops === 1 ? 'drop' : 'drops'}. One complete story.`
}

/* ------------------------------------------------------------------ */
/* Reward items (Figma 06–07)                                          */
/* ------------------------------------------------------------------ */

/** The filter chips on a reward: images and GIFs share "Visuals". */
export type RewardFilter = 'ALL' | 'VIDEO' | 'AUDIO' | 'VISUAL'

export const FILTER_LABEL: Record<RewardFilter, string> = {
    ALL: 'All',
    VIDEO: 'Videos',
    AUDIO: 'Tracks',
    VISUAL: 'Visuals',
}

export function matchesFilter(kind: RewardItemKind | null, filter: RewardFilter): boolean {
    if (filter === 'ALL') return true
    if (filter === 'VISUAL') return kind === 'IMAGE' || kind === 'GIF'
    return kind === filter
}

/**
 * How many items each chip holds. "All" is every item, including files of a
 * type the server does not know (`kind: null`), which belong to no other chip.
 */
export function filterCounts(items: Pick<RewardItem, 'kind'>[]): Record<RewardFilter, number> {
    const count = (f: RewardFilter) => items.filter((i) => matchesFilter(i.kind, f)).length
    return { ALL: items.length, VIDEO: count('VIDEO'), AUDIO: count('AUDIO'), VISUAL: count('VISUAL') }
}

const KIND_LABEL: Record<RewardItemKind, string> = { VIDEO: 'Video', AUDIO: 'Music', GIF: 'GIF', IMAGE: 'Image' }

/**
 * expo-image caches by URL, but a reward link is signed afresh on every fetch,
 * so the same file would download again each open. Key it by the stored asset
 * instead — a replaced file is a new asset, so it still refreshes.
 */
export function rewardCacheKey(item: Pick<RewardItem, 'assetId'>): string {
    return `reward-asset-${item.assetId}`
}

/** "JPG" from "poster.jpg", else from "image/jpeg". */
export function fileType(item: Pick<RewardItem, 'fileName' | 'mimeType'>): string | null {
    const ext = item.fileName.includes('.') ? item.fileName.split('.').pop() : null
    const raw = ext || item.mimeType.split('/')[1] || null
    if (!raw) return null
    const upper = raw.toUpperCase()
    return upper === 'JPEG' ? 'JPG' : upper
}

/**
 * The grey line under an item's title: "Video · 48.2 MB", "Image · JPG".
 * The API carries no duration or pixel size, so where the design shows
 * "Video · 12:48" the size stands in; the player shows the real length once
 * the file has loaded.
 */
export function itemMeta(item: Pick<RewardItem, 'kind' | 'fileName' | 'mimeType' | 'sizeBytes'>): string {
    const label = item.kind ? KIND_LABEL[item.kind] : 'File'
    const detail = item.kind === 'IMAGE' ? fileType(item) : formatBytes(item.sizeBytes)
    return detail ? `${label} · ${detail}` : label
}

/**
 * The poster line (Figma 10): "PNG · 2400 × 3600 · 8.4 MB". The pixel size is
 * not in the API; the viewer passes it once the image has loaded.
 */
export function posterMeta(
    item: Pick<RewardItem, 'fileName' | 'mimeType' | 'sizeBytes'>,
    pixels?: { width: number; height: number } | null,
): string {
    return [
        fileType(item),
        pixels && pixels.width > 0 && pixels.height > 0 ? `${pixels.width} × ${pixels.height}` : null,
        formatBytes(item.sizeBytes),
    ]
        .filter(Boolean)
        .join(' · ')
}

/** "04:18", or "1:02:09" past an hour. Negative / unknown → "00:00". */
export function formatClock(seconds: number): string {
    const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = s % 60
    const mm = String(m).padStart(2, '0')
    const ss = String(sec).padStart(2, '0')
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** "12 min 48 sec" — the length under a video's title. Empty until it is known. */
export function formatLength(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return ''
    const s = Math.round(seconds)
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = s % 60
    return [h ? `${h} hr` : '', m ? `${m} min` : '', sec ? `${sec} sec` : ''].filter(Boolean).join(' ')
}
