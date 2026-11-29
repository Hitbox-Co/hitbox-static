import { InfiniteData, keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'

import { DiscoverCreatorItem, DiscoverProductItem } from '@/features/discover/types/discover'
import { ApiRequestError, useApi } from '@/lib/api'
import { SearchResponse, SearchSection, SearchUserItem } from '../types/search'
import { buildSearchPath, searchKeys } from './routes'

/** A refusal (e.g. 422 on a bad `q`) will not change on retry. */
const retrySearch = (count: number, err: unknown) =>
    !(err instanceof ApiRequestError && err.status >= 400 && err.status < 500) && count < 2

/**
 * GET /api/v1/search?q= — the overview: the first `limit` products, artists and
 * collectors (default 5 each) with each section's full `total` for "See all N".
 * Public. Pass an already-normalised `q` (see `normalizeSearchTerm`); an empty
 * one keeps the query idle. `keepPreviousData` holds the last results on screen
 * while the next text loads.
 */
export function useSearchOverview(q: string, options: { enabled?: boolean; limit?: number } = {}) {
    const api = useApi()
    const limit = options.limit ?? 5

    return useQuery({
        queryKey: searchKeys.overview(q, limit),
        queryFn: async () => (await api.getRaw<SearchResponse>(buildSearchPath({ q, type: 'all', limit }))).data,
        enabled: !!q && (options.enabled ?? true),
        placeholderData: keepPreviousData,
        staleTime: 1000 * 30,
        retry: retrySearch,
    })
}

/**
 * GET /api/v1/search?q=&type=&page= with page-by-page accumulation — one section
 * ("See all" on Products, Artists or People). Use `pagedItems` / `pagedTotal` to
 * read it; `fetchNextPage` / `hasNextPage` follow the response `meta`.
 */
export function useSearchInfinite(
    q: string,
    type: 'products' | 'artists' | 'users',
    options: { enabled?: boolean; limit?: number } = {},
) {
    const api = useApi()
    const limit = options.limit ?? 20

    return useInfiniteQuery({
        queryKey: searchKeys.list(q, type, limit),
        queryFn: ({ pageParam }) => api.getRaw<SearchResponse>(buildSearchPath({ q, type, page: pageParam, limit })),
        initialPageParam: 1,
        getNextPageParam: (last) => (last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
        enabled: !!q && (options.enabled ?? true),
        placeholderData: keepPreviousData,
        staleTime: 1000 * 30,
        retry: retrySearch,
    })
}

interface SectionItems {
    products: DiscoverProductItem
    artists: DiscoverCreatorItem
    users: SearchUserItem
}

/** Every item loaded so far for one section of a `useSearchInfinite` result. */
export function pagedItems<K extends keyof SectionItems>(
    data: InfiniteData<SearchResponse> | undefined,
    key: K,
): SectionItems[K][] {
    return (data?.pages ?? []).flatMap((page) => (page.data[key] as SearchSection<SectionItems[K]> | null)?.items ?? [])
}

/** The section's full match count (from the first page). */
export function pagedTotal(data: InfiniteData<SearchResponse> | undefined, key: keyof SectionItems): number {
    return data?.pages[0]?.data[key]?.total ?? 0
}
