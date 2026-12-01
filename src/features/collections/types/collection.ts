/**
 * Types for the Collections module — mirrors `/api/v1/collections` in the
 * backend API reference (`collections-api.md`). Backs the "My Collection" tab:
 * the physical items a user owns, their stats, and the public/private switch per
 * item. There is no "add to collection" endpoint: items reach the shelf only by
 * an NFC claim.
 */

export type CollectionVisibility = 'PUBLIC' | 'PRIVATE'

export type ClaimedStatus = 'UNCLAIMED' | 'CLAIMED' | 'IN_TRANSFER' | 'FLAGGED'

/** The serialized unit a shelf row is: copy #14 of an edition. */
export interface CollectionSku {
    /** What `PATCH /collections/me/:skuId` takes — not the shelf-row id, not the product id. */
    id: string
    skuCode: string
    /** "#14" — position in the edition. */
    serialNumber: number
    claimedStatus: ClaimedStatus
}

/** Product card embedded in a shelf row — tap → GET /products/:id for full detail. */
export interface CollectionProductCard {
    /** The drop id. */
    id: string
    name: string
    /** Primary image; null when the drop has none (or the server has no storage bucket). */
    imageUrl: string | null
    /** Free-form text, null when not set. Format it for display; never switch on it as an enum. */
    rarity: string | null
    /** 0 when none is set. */
    rewardPoints: number
}

/**
 * One shelf row = **one serialized unit**. A user who owns three copies of the
 * same drop has three rows.
 */
export interface CollectionItem {
    /** Shelf-row id (not used in any path). */
    id: string
    visibility: CollectionVisibility
    /** When it reached the shelf — the claim. */
    acquiredAt: string
    sku: CollectionSku
    product: CollectionProductCard
}

/** Query params for GET /api/v1/collections/me. (There is no genre filter any more.) */
export interface MyCollectionFilters {
    visibility?: CollectionVisibility
    /** int ≥ 1, default 1. */
    page?: number
    /** int 1–50, default 20. */
    limit?: number
}

/** Query params for GET /api/v1/collections/user/:userId (always PUBLIC items only). */
export interface UserCollectionFilters {
    page?: number
    limit?: number
}

/** Body for PATCH /api/v1/collections/me/:skuId. */
export interface UpdateVisibilityInput {
    visibility: CollectionVisibility
}

/** GET /api/v1/collections/me/stats — aggregated stats for the Collections screen. */
export interface CollectionStats {
    /** Every live shelf row. */
    totalClaimedItems: number
    /** Artist collections the user owns at least one item from. */
    totalArtistCollections: number
    collectionProgress: {
        /** The user's items that belong to an artist collection (units, so two copies count twice). */
        owned: number
        /** Σ maximumLimit of those collections. */
        total: number
        /** round(owned / total × 100), 0–100; 0 when total is 0. */
        percentage: number
    }
}

/**
 * One collection's progress, as the server counts it: the collection's released
 * drops, and the ones you hold a claimed unit of (one per drop; paid but
 * unclaimed does not count). Same rule the collection reward unlocks on.
 */
export interface CollectionSetProgress {
    owned: number
    total: number
    missing: number
    /** round(owned / total × 100); 0 when total is 0. */
    percentage: number
    /** total > 0 and nothing missing. */
    complete: boolean
}

/** One drop of a collection's set, flagged owned or missing. */
export interface CollectionSetDrop {
    id: string
    name: string
    imageUrl: string | null
    rarity: string | null
    category: string | null
    artist: { id: string; name: string; slug: string } | null
    totalSupply: number | null
    rewardPoints: number | null
    /** POST /checkout would accept it now. */
    isPurchasable: boolean
    /** e.g. NO_PRICE, NOT_AVAILABLE_IN_REGION. */
    unavailableReason: string | null
    /** You hold a claimed unit of it; null for a guest. */
    owned: boolean | null
}

/** GET /api/v1/collections/:collectionId/progress — a collection's whole set, owned and missing. */
export interface CollectionSet {
    collection: {
        id: string
        name: string
        slug: string
        description: string | null
        heroImageUrl: string | null
        artist: { id: string; name: string; slug: string }
    }
    /** Null for a guest. */
    progress: CollectionSetProgress | null
    /** Release order. */
    drops: CollectionSetDrop[]
}

/** One collection card on an artist's profile, with MY progress (null for a guest). */
export interface ArtistCollectionCard {
    /** The collectionId — opens GET /collections/:collectionId/progress. */
    id: string
    name: string
    slug: string
    description: string | null
    heroImageUrl: string | null
    /** Released drops, the "of N". */
    totalDrops: number
    progress: CollectionSetProgress | null
}

/** GET /api/v1/collections/artist/:artistId — an artist's public collections, each with my progress. */
export interface ArtistCollections {
    artist: { id: string; name: string; slug: string }
    items: ArtistCollectionCard[]
}
