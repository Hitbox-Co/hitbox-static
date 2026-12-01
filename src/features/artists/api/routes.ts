/**
 * TanStack Query keys for the artist profile. Every URL it reads belongs to
 * another module (`/discover/creators`, `/collections/artist/:id`, `/products`,
 * `/rewards/collections/:id`), so only keys live here.
 */
export const artistKeys = {
    all: ['artists'] as const,
    identity: (artistId: string) => ['artists', 'identity', artistId] as const,
    releases: (artistId: string, limit: number) => ['artists', 'releases', artistId, limit] as const,
}
