import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import React from 'react'

import { useFollowArtist, useIsFollowingArtist } from '../follows'

const ME = '3f6a2c1e-8b4d-4e7a-9c2f-1d5e6b7a8c90'
const ARTIST = '23ef4303-f877-4dc5-a375-ab4fe568b361'

const mockPost = jest.fn()
const mockDelete = jest.fn()
const mockGetPage = jest.fn()

jest.mock('@clerk/clerk-expo', () => ({ useAuth: () => ({ isSignedIn: true }) }))
jest.mock('@/features/profile/api/getProfile', () => ({ useMe: () => ({ data: { id: '3f6a2c1e-8b4d-4e7a-9c2f-1d5e6b7a8c90' } }) }))
jest.mock('@/lib/api', () => ({
    ApiRequestError: class extends Error {},
    useApi: () => ({ post: mockPost, delete: mockDelete, getPage: mockGetPage }),
}))
jest.mock('@/lib/api-errors', () => ({ describeApiError: (_e: unknown, f: string) => f }))
jest.mock('@/lib/queries', () => ({ queryKeys: { me: ['users', 'me'], user: (id: string) => ['users', id] } }))

let client: QueryClient
const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>

const artist = (id: string) => ({ id, name: 'x', slug: 'x', avatarUrl: null, followedAt: '2026-01-01' })
const pageOf = (ids: string[], page: number, totalPages: number) => ({ data: ids.map(artist), meta: { page, limit: 50, total: 0, totalPages } })

beforeEach(() => {
    jest.clearAllMocks()
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useIsFollowingArtist', () => {
    it('finds an artist that is not on the first page of the following list', async () => {
        mockGetPage.mockImplementation(async (path: string) =>
            path.includes('page=2') ? pageOf([ARTIST], 2, 2) : pageOf(['a', 'b'], 1, 2),
        )
        const { result } = renderHook(() => useIsFollowingArtist(ARTIST), { wrapper })

        await waitFor(() => expect(result.current).toBe(true))
        expect(mockGetPage).toHaveBeenCalledTimes(2)
        expect(mockGetPage.mock.calls[0][0]).toContain(`/api/v1/follows/users/${ME}/following?type=artists&page=1&limit=50`)
    })

    it('is false when the artist is on no page', async () => {
        mockGetPage.mockResolvedValue(pageOf(['a'], 1, 1))
        const { result } = renderHook(() => useIsFollowingArtist(ARTIST), { wrapper })

        await waitFor(() => expect(result.current).toBe(false))
    })
})

describe('useFollowArtist', () => {
    it('POSTs to follow and DELETEs to unfollow', async () => {
        mockPost.mockResolvedValue({ following: true, followerCount: 1 })
        mockDelete.mockResolvedValue(undefined)
        const { result } = renderHook(() => useFollowArtist(), { wrapper })

        await act(async () => { await result.current.mutateAsync({ artistId: ARTIST, follow: true }) })
        expect(mockPost).toHaveBeenCalledWith(`/api/v1/follows/artists/${ARTIST}`)

        await act(async () => { await result.current.mutateAsync({ artistId: ARTIST, follow: false }) })
        expect(mockDelete).toHaveBeenCalledWith(`/api/v1/follows/artists/${ARTIST}`)
    })

    it('stays pending until the following list has been re-read', async () => {
        // The list the button reads from, first without the artist, then with it.
        let followed = false
        let releaseRefetch: () => void = () => {}
        mockGetPage.mockImplementation(async () => {
            if (followed) await new Promise<void>((r) => { releaseRefetch = r })
            return pageOf(followed ? [ARTIST] : [], 1, 1)
        })
        mockPost.mockImplementation(async () => { followed = true; return { following: true, followerCount: 1 } })

        const { result } = renderHook(() => ({ is: useIsFollowingArtist(ARTIST), mut: useFollowArtist() }), { wrapper })
        await waitFor(() => expect(result.current.is).toBe(false))

        let settled = false
        act(() => { result.current.mut.mutateAsync({ artistId: ARTIST, follow: true }).then(() => { settled = true }) })

        // POST answered, refetch still in flight: not settled, list still stale.
        await waitFor(() => expect(mockPost).toHaveBeenCalled())
        await waitFor(() => expect(mockGetPage).toHaveBeenCalledTimes(2))
        expect(settled).toBe(false)
        expect(result.current.mut.isPending).toBe(true)

        await act(async () => { releaseRefetch() })
        await waitFor(() => expect(settled).toBe(true))
        await waitFor(() => expect(result.current.is).toBe(true))
    })
})
