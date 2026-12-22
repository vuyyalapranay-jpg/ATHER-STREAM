import type { DetailTarget, MediaType, PageId } from '../types/tmdb';

const VALID_PAGES: ReadonlySet<PageId> = new Set([
  'discover',
  'movies',
  'series',
  'anime',
  'collections',
  'search',
  'watchlist',
  'profile',
]);

export interface UrlAppState {
  activePage: PageId;
  detailTarget: DetailTarget | null;
}

/**
 * Parses a URL hash such as "#/movies" or "#/discover?detail=movie:693134"
 * into activePage and detailTarget. Falls back safely on invalid input.
 */
export function parseUrlHash(hash: string): UrlAppState {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) {
    return { activePage: 'discover', detailTarget: null };
  }

  const [rawPath, rawQuery = ''] = cleaned.split('?');
  const candidatePage = rawPath.split('/')[0].toLowerCase() as PageId;
  const activePage: PageId = VALID_PAGES.has(candidatePage) ? candidatePage : 'discover';

  let detailTarget: DetailTarget | null = null;
  if (rawQuery) {
    const params = new URLSearchParams(rawQuery);
    const detailParam = params.get('detail');
    if (detailParam) {
      const match = /^(movie|tv):(\d+)$/.exec(detailParam.trim());
      if (match) {
        const mediaType = match[1] as MediaType;
        const id = Number.parseInt(match[2], 10);
        if (Number.isFinite(id) && id > 0) {
          detailTarget = { mediaType, id };
        }
      }
    }
  }

  return { activePage, detailTarget };
}

/**
 * Serializes activePage and optional detailTarget to a deterministic hash string.
 */
export function buildUrlHash(activePage: PageId, detailTarget: DetailTarget | null): string {
  const base = `#/${activePage}`;
  if (!detailTarget) return base;
  return `${base}?detail=${detailTarget.mediaType}:${detailTarget.id}`;
}
