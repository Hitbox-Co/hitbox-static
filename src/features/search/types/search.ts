import { DiscoverCreatorItem, DiscoverProductItem } from '@/features/discover/types/discover'
import { PageMeta } from '@/lib/api'

/** `type` accepted by GET /api/v1/search. `all` is the three-section overview. */
export type SearchType = 'all' | 'products' | 'artists' | 'users'

/** A collector row. No email, phone, bio or follow state; open `GET /users/:id` for more. */
export interface SearchUserItem {
    id: string
    /** Null if the user never set one. */
    handle: string | null
    /** Null if none. */
    fullName: string | null
    avatarUrl: string | null
    /** Private profile: tapping shows name + stats, no items. */
    isPrivate: boolean
}

/** One section of a result: its items and the full count for a "See all N" link. */
export interface SearchSection<T> {
    items: T[]
    total: number
}

/**
 * `data` of GET /api/v1/search. With `type=all` every section is filled and there
 * is no `meta`; with a single type only that section is filled (the others are null).
 * Products are the Discover drop card, artists the Discover creator row.
 */
export interface SearchData {
    /** The text actually searched (trimmed, leading "@" removed). */
    query: string
    type: SearchType
    page: number
    limit: number
    products: SearchSection<DiscoverProductItem> | null
    artists: SearchSection<DiscoverCreatorItem> | null
    users: SearchSection<SearchUserItem> | null
}

/** The body as sent: `meta` only comes with a single `type`. */
export interface SearchResponse {
    data: SearchData
    meta?: PageMeta
}

/** Query params for GET /api/v1/search. */
export interface SearchParams {
    /** Required, 1–100 chars after trimming. */
    q: string
    /** Default `all`. */
    type?: SearchType
    /** int ≥ 1; only used with a single `type`. */
    page?: number
    /** `all`: size of each section (≤ 20, default 5). A single type: ≤ 50, default 20. */
    limit?: number
}
