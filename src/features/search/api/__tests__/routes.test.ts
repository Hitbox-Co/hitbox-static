import { buildSearchPath, normalizeSearchTerm, searchKeys, SEARCH_ROUTES } from '../routes'

describe('SEARCH_ROUTES', () => {
  it('exposes the search path', () => {
    expect(SEARCH_ROUTES.search).toBe('/api/v1/search')
  })
})

describe('normalizeSearchTerm', () => {
  it('trims and drops one leading @', () => {
    expect(normalizeSearchTerm('  @mia ')).toBe('mia')
    expect(normalizeSearchTerm('mia')).toBe('mia')
  })

  it('returns an empty string when nothing searchable is left', () => {
    expect(normalizeSearchTerm('   ')).toBe('')
    expect(normalizeSearchTerm('@')).toBe('')
  })

  it('cuts the text to 100 characters', () => {
    expect(normalizeSearchTerm('a'.repeat(150))).toHaveLength(100)
  })
})

describe('buildSearchPath', () => {
  it('sends only q for the overview', () => {
    expect(buildSearchPath({ q: 'nova' })).toBe('/api/v1/search?q=nova')
    expect(buildSearchPath({ q: 'nova', type: 'all', limit: 5 })).toBe('/api/v1/search?q=nova&limit=5')
  })

  it('adds type, page and limit for one section', () => {
    expect(buildSearchPath({ q: 'nova', type: 'artists', page: 2, limit: 20 })).toBe(
      '/api/v1/search?q=nova&type=artists&page=2&limit=20',
    )
  })

  it('encodes the text', () => {
    expect(buildSearchPath({ q: '@mia lopez' })).toBe('/api/v1/search?q=%40mia+lopez')
  })
})

describe('searchKeys', () => {
  it('keys the overview and each list by text, type and size', () => {
    expect(searchKeys.overview('nova', 5)).toEqual(['search', 'overview', 'nova', 5])
    expect(searchKeys.list('nova', 'users', 20)).toEqual(['search', 'list', 'users', 'nova', 20])
  })
})
