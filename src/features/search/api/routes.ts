import { SearchParams, SearchType } from '../types/search'

/** Search module endpoint (public — a token is optional: it adds `isWishlisted` and hides you from People). */
export const SEARCH_ROUTES = {
    /** GET — products, artists and collectors that match the text, in one call. */
    search: '/api/v1/search',
} as const

/** TanStack Query keys for the search feature. */
export const searchKeys = {
    all: ['search'] as const,
    overview: (q: string, limit: number) => ['search', 'overview', q, limit] as const,
    list: (q: string, type: Exclude<SearchType, 'all'>, limit: number) => ['search', 'list', type, q, limit] as const,
}

/** The longest `q` the endpoint accepts. */
export const MAX_SEARCH_LENGTH = 100

/**
 * What to send as `q`: trimmed, one leading "@" dropped (the server ignores it
 * too, but a lone "@" would be an empty, rejected `q`) and cut to 100 chars.
 * Returns "" when nothing searchable is left, so callers can skip the request.
 */
export function normalizeSearchTerm(raw: string): string {
    return raw.trim().replace(/^@/, '').trim().slice(0, MAX_SEARCH_LENGTH)
}

export function buildSearchPath({ q, type, page, limit }: SearchParams) {
    const params = new URLSearchParams()
    params.append('q', q)
    if (type && type !== 'all') params.append('type', type)
    if (page) params.append('page', String(page))
    if (limit) params.append('limit', String(limit))
    return `${SEARCH_ROUTES.search}?${params.toString()}`
}
