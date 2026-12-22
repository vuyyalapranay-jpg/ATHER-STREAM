import type {
  ApiErrorCode,
  ApiErrorPayload,
  CatalogCardItem,
  GenreRecord,
  HomeFeedPayload,
  MovieDetail,
  NormalizedMovie,
  NormalizedPerson,
  NormalizedTvSeries,
  PaginatedResponse,
  SearchResponse,
  SearchScope,
  TmdbImageConfig,
  TvSeriesDetail,
} from '../../types/tmdb';
import { CACHE_TTLS, TtlRequestCache } from './cache';
import { ANIME_CLASSIFICATION_CONFIG, DEFAULT_IMAGE_CONFIG } from './config';
import {
  dedupeHomeSections,
  normalizeGenres,
  normalizeImageConfig,
  normalizeMovie,
  normalizeMovieDetail,
  normalizePerson,
  normalizeTvDetail,
  normalizeTvSeries,
  toCardItemFromMovie,
  toCardItemFromTv,
} from './normalize';

const TMDB_API_BASE = 'https://api.themoviedb.org/3';

export class TmdbServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'TmdbServiceError';
    this.code = payload.code;
    this.status = payload.status;
    this.retryAfterSeconds = payload.retryAfterSeconds;
  }

  toPayload(): ApiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      status: this.status,
      ...(this.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: this.retryAfterSeconds }
        : {}),
    };
  }
}

export interface TmdbServiceOptions {
  apiReadAccessToken: string | undefined;
  fetchImpl?: typeof fetch;
  cache?: TtlRequestCache;
}

export interface DiscoverQueryOptions {
  page?: number;
  genreId?: number;
  originalLanguage?: string;
  sortBy?: string;
  minVoteCount?: number;
  region?: string;
  language?: string;
}

export interface AnimeQueryOptions {
  kind: 'movie' | 'tv';
  mode: 'popular' | 'recent';
  page?: number;
  genreId?: number;
  region?: string;
  language?: string;
}

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Cloudflare-Workers-compatible TMDB API service adapter.
 * Uses only Web-standard `fetch`, `URL`, `Headers`, and `AbortSignal.timeout`.
 * Credentials stay strictly server-side and are never included in errors or responses.
 */
export function createTmdbService(options: TmdbServiceOptions) {
  const token = options.apiReadAccessToken?.trim() || '';
  const fetchFn = options.fetchImpl ?? fetch;
  const cache = options.cache ?? new TtlRequestCache(400);

  const isConfigured = () => token.length > 0;

  function ensureConfigured(): void {
    if (!isConfigured()) {
      throw new TmdbServiceError({
        code: 'MISSING_API_TOKEN',
        status: 503,
        message:
          'TMDB API credentials are not configured. Set the server-side TMDB_API_READ_ACCESS_TOKEN secret to enable live movie, television, and anime metadata.',
      });
    }
  }

  async function requestJson(
    path: string,
    params: Record<string, string | number | boolean | undefined>,
    ttlMs: number,
  ): Promise<unknown> {
    ensureConfigured();

    // Enforce strict upstream TMDB origin and relative path prefix
    const safePath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${TMDB_API_BASE}${safePath}`);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const cacheKey = url.toString();

    return cache.getOrFetch(cacheKey, ttlMs, async () => {
      const maxRetries = 2;
      let attempt = 0;

      while (true) {
        let response: Response;
        try {
          response = await fetchFn(url.toString(), {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
            },
            signal: AbortSignal.timeout(10_000),
          });
        } catch {
          if (attempt < maxRetries) {
            attempt += 1;
            await new Promise((r) => setTimeout(r, 250 * attempt));
            continue;
          }
          throw new TmdbServiceError({
            code: 'NETWORK_ERROR',
            status: 502,
            message: 'Unable to reach The Movie Database right now. Please try again shortly.',
          });
        }

        if (response.ok) {
          return response.json();
        }

        if (response.status === 429) {
          const retryHeader = response.headers.get('Retry-After');
          const parsedRetry = retryHeader ? Number(retryHeader) : NaN;
          const retryAfterSeconds =
            Number.isFinite(parsedRetry) && parsedRetry > 0 ? Math.ceil(parsedRetry) : 2;
          if (attempt < 1 && retryAfterSeconds <= 3) {
            attempt += 1;
            await new Promise((r) => setTimeout(r, retryAfterSeconds * 1000));
            continue;
          }
          throw new TmdbServiceError({
            code: 'RATE_LIMITED',
            status: 429,
            retryAfterSeconds,
            message: 'TMDB rate limit reached. Please wait a moment and try again.',
          });
        }

        if (response.status >= 500 && attempt < maxRetries) {
          attempt += 1;
          await new Promise((r) => setTimeout(r, 300 * attempt));
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          throw new TmdbServiceError({
            code: 'UNAUTHORIZED',
            status: 401,
            message:
              'The configured TMDB API Read Access Token was rejected. Verify it is a valid TMDB v4 Read Access Token.',
          });
        }

        if (response.status === 404) {
          throw new TmdbServiceError({
            code: 'NOT_FOUND',
            status: 404,
            message: 'The requested title could not be found on TMDB.',
          });
        }

        throw new TmdbServiceError({
          code: 'UPSTREAM_ERROR',
          status: response.status >= 400 && response.status < 600 ? response.status : 502,
          message: 'TMDB returned an unexpected error while loading data.',
        });
      }
    });
  }

  function toPaginatedCards<T>(
    raw: unknown,
    mapper: (item: unknown) => T | null,
  ): PaginatedResponse<T> {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const resultsRaw = Array.isArray(obj.results) ? obj.results : [];
    const results = resultsRaw
      .map(mapper)
      .filter((item): item is T => item !== null);
    return {
      page: typeof obj.page === 'number' && obj.page > 0 ? obj.page : 1,
      totalPages:
        typeof obj.total_pages === 'number' && obj.total_pages > 0
          ? Math.min(obj.total_pages, 500)
          : 1,
      totalResults:
        typeof obj.total_results === 'number' && obj.total_results >= 0
          ? obj.total_results
          : results.length,
      results,
    };
  }

  async function getImageConfig(): Promise<TmdbImageConfig> {
    if (!isConfigured()) return DEFAULT_IMAGE_CONFIG;
    try {
      const raw = await requestJson('/configuration', {}, CACHE_TTLS.config);
      return normalizeImageConfig(raw);
    } catch {
      return DEFAULT_IMAGE_CONFIG;
    }
  }

  async function getGenres(language = 'en-US'): Promise<{
    movie: GenreRecord[];
    tv: GenreRecord[];
  }> {
    const [movieRaw, tvRaw] = await Promise.all([
      requestJson('/genre/movie/list', { language }, CACHE_TTLS.genres),
      requestJson('/genre/tv/list', { language }, CACHE_TTLS.genres),
    ]);
    return {
      movie: normalizeGenres(movieRaw),
      tv: normalizeGenres(tvRaw),
    };
  }

  async function getMoviesList(
    category: 'popular' | 'now_playing' | 'upcoming' | 'top_rated',
    opts: { page?: number; region?: string; language?: string } = {},
  ): Promise<PaginatedResponse<CatalogCardItem>> {
    const raw = await requestJson(
      `/movie/${category}`,
      {
        page: opts.page ?? 1,
        region: opts.region,
        language: opts.language ?? 'en-US',
      },
      CACHE_TTLS.list,
    );
    return toPaginatedCards(raw, (entry) => {
      const normalized = normalizeMovie(entry);
      return normalized ? toCardItemFromMovie(normalized) : null;
    });
  }

  async function discoverMovies(
    opts: DiscoverQueryOptions = {},
  ): Promise<PaginatedResponse<CatalogCardItem>> {
    const raw = await requestJson(
      '/discover/movie',
      {
        page: opts.page ?? 1,
        language: opts.language ?? 'en-US',
        region: opts.region,
        sort_by: opts.sortBy ?? 'popularity.desc',
        with_genres: opts.genreId ? String(opts.genreId) : undefined,
        with_original_language: opts.originalLanguage,
        'vote_count.gte': opts.minVoteCount,
        include_adult: false,
      },
      CACHE_TTLS.list,
    );
    return toPaginatedCards(raw, (entry) => {
      const normalized = normalizeMovie(entry);
      return normalized ? toCardItemFromMovie(normalized) : null;
    });
  }

  async function getTvList(
    category: 'popular' | 'top_rated',
    opts: { page?: number; language?: string } = {},
  ): Promise<PaginatedResponse<CatalogCardItem>> {
    const raw = await requestJson(
      `/tv/${category}`,
      {
        page: opts.page ?? 1,
        language: opts.language ?? 'en-US',
      },
      CACHE_TTLS.list,
    );
    return toPaginatedCards(raw, (entry) => {
      const normalized = normalizeTvSeries(entry);
      return normalized ? toCardItemFromTv(normalized) : null;
    });
  }

  async function discoverTv(
    opts: DiscoverQueryOptions = {},
  ): Promise<PaginatedResponse<CatalogCardItem>> {
    const raw = await requestJson(
      '/discover/tv',
      {
        page: opts.page ?? 1,
        language: opts.language ?? 'en-US',
        sort_by: opts.sortBy ?? 'popularity.desc',
        with_genres: opts.genreId ? String(opts.genreId) : undefined,
        with_original_language: opts.originalLanguage,
        'vote_count.gte': opts.minVoteCount,
        include_adult: false,
      },
      CACHE_TTLS.list,
    );
    return toPaginatedCards(raw, (entry) => {
      const normalized = normalizeTvSeries(entry);
      return normalized ? toCardItemFromTv(normalized) : null;
    });
  }

  async function getAnime(opts: AnimeQueryOptions): Promise<PaginatedResponse<CatalogCardItem>> {
    const { kind, mode, page = 1, genreId, region, language = 'en-US' } = opts;
    const animationId = ANIME_CLASSIFICATION_CONFIG.animationGenreId;
    const genresParam =
      genreId && genreId !== animationId ? `${animationId},${genreId}` : String(animationId);
    const keywordsParam = ANIME_CLASSIFICATION_CONFIG.animeKeywordIds.join('|');

    const now = new Date();
    const oneYearAgo = new Date(now);
    oneYearAgo.setFullYear(now.getFullYear() - 1);

    if (kind === 'movie') {
      const raw = await requestJson(
        '/discover/movie',
        {
          page,
          language,
          region,
          include_adult: false,
          with_genres: genresParam,
          with_original_language: 'ja',
          with_keywords: mode === 'popular' ? keywordsParam : undefined,
          sort_by: mode === 'recent' ? 'primary_release_date.desc' : 'popularity.desc',
          'primary_release_date.gte': mode === 'recent' ? formatIsoDate(oneYearAgo) : undefined,
          'primary_release_date.lte': mode === 'recent' ? formatIsoDate(now) : undefined,
          'vote_count.gte': mode === 'popular' ? 20 : 1,
        },
        CACHE_TTLS.list,
      );
      return toPaginatedCards(raw, (entry) => {
        const normalized = normalizeMovie(entry, [...ANIME_CLASSIFICATION_CONFIG.animeKeywordIds]);
        return normalized ? toCardItemFromMovie(normalized) : null;
      });
    }

    const raw = await requestJson(
      '/discover/tv',
      {
        page,
        language,
        include_adult: false,
        with_genres: genresParam,
        with_original_language: 'ja',
        with_keywords: mode === 'popular' ? keywordsParam : undefined,
        sort_by: mode === 'recent' ? 'first_air_date.desc' : 'popularity.desc',
        'first_air_date.gte': mode === 'recent' ? formatIsoDate(oneYearAgo) : undefined,
        'first_air_date.lte': mode === 'recent' ? formatIsoDate(now) : undefined,
        'vote_count.gte': mode === 'popular' ? 20 : 1,
      },
      CACHE_TTLS.list,
    );
    return toPaginatedCards(raw, (entry) => {
      const normalized = normalizeTvSeries(entry, [...ANIME_CLASSIFICATION_CONFIG.animeKeywordIds]);
      return normalized ? toCardItemFromTv(normalized) : null;
    });
  }

  async function getTrendingAllWeek(language = 'en-US'): Promise<CatalogCardItem[]> {
    const raw = await requestJson('/trending/all/week', { language }, CACHE_TTLS.home);
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const results = Array.isArray(obj.results) ? obj.results : [];
    const items: CatalogCardItem[] = [];
    for (const entry of results) {
      if (!entry || typeof entry !== 'object') continue;
      const mediaType = (entry as Record<string, unknown>).media_type;
      if (mediaType === 'movie') {
        const m = normalizeMovie(entry);
        if (m) items.push(toCardItemFromMovie(m));
      } else if (mediaType === 'tv') {
        const t = normalizeTvSeries(entry);
        if (t) items.push(toCardItemFromTv(t));
      }
    }
    return items;
  }

  async function getHomeFeed(region = 'US', language = 'en-US'): Promise<HomeFeedPayload> {
    const [
      imageConfig,
      genres,
      trending,
      popularMovies,
      popularTv,
      nowPlaying,
      upcoming,
      topRated,
      popularAnimeMovies,
      popularAnimeSeries,
    ] = await Promise.all([
      getImageConfig(),
      getGenres(language),
      getTrendingAllWeek(language),
      getMoviesList('popular', { page: 1, region, language }),
      getTvList('popular', { page: 1, language }),
      getMoviesList('now_playing', { page: 1, region, language }),
      getMoviesList('upcoming', { page: 1, region, language }),
      getMoviesList('top_rated', { page: 1, region, language }),
      getAnime({ kind: 'movie', mode: 'popular', page: 1, region, language }),
      getAnime({ kind: 'tv', mode: 'popular', page: 1, language }),
    ]);

    const heroCandidates = trending
      .filter((item) => Boolean(item.backdropPath) && item.overview.trim().length > 20)
      .slice(0, 5);
    const hero =
      heroCandidates.length > 0
        ? heroCandidates
        : popularMovies.results.filter((item) => Boolean(item.backdropPath)).slice(0, 4);

    const sections = dedupeHomeSections({
      trending,
      popularMovies: popularMovies.results,
      popularTv: popularTv.results,
      nowPlaying: nowPlaying.results,
      upcoming: upcoming.results,
      topRated: topRated.results,
      popularAnimeMovies: popularAnimeMovies.results,
      popularAnimeSeries: popularAnimeSeries.results,
    });

    return {
      region,
      language,
      imageConfig,
      hero,
      sections,
      genres,
      fetchedAt: new Date().toISOString(),
    };
  }

  async function getMovieDetail(
    id: number,
    region = 'US',
    language = 'en-US',
  ): Promise<MovieDetail> {
    const raw = await requestJson(
      `/movie/${id}`,
      {
        language,
        append_to_response: 'credits,recommendations,similar,watch/providers,release_dates,keywords',
      },
      CACHE_TTLS.detail,
    );
    const normalized = normalizeMovieDetail(raw, region);
    if (!normalized) {
      throw new TmdbServiceError({
        code: 'NOT_FOUND',
        status: 404,
        message: 'Movie details could not be loaded for this identifier.',
      });
    }
    return normalized;
  }

  async function getTvDetail(
    id: number,
    region = 'US',
    language = 'en-US',
  ): Promise<TvSeriesDetail> {
    const raw = await requestJson(
      `/tv/${id}`,
      {
        language,
        append_to_response: 'credits,recommendations,similar,watch/providers,content_ratings,keywords',
      },
      CACHE_TTLS.detail,
    );
    const normalized = normalizeTvDetail(raw, region);
    if (!normalized) {
      throw new TmdbServiceError({
        code: 'NOT_FOUND',
        status: 404,
        message: 'TV series details could not be loaded for this identifier.',
      });
    }
    return normalized;
  }

  async function search(opts: {
    query: string;
    scope: SearchScope;
    page?: number;
    language?: string;
  }): Promise<SearchResponse> {
    const { query, scope, page = 1, language = 'en-US' } = opts;
    const trimmed = query.trim();

    if (!trimmed) {
      return {
        query: '',
        scope,
        page: 1,
        totalPages: 1,
        totalResults: 0,
        movies: [],
        tv: [],
        people: [],
      };
    }

    if (scope === 'movie') {
      const raw = await requestJson(
        '/search/movie',
        { query: trimmed, page, language, include_adult: false },
        CACHE_TTLS.search,
      );
      const paged = toPaginatedCards(raw, (entry) => {
        const m = normalizeMovie(entry);
        return m ? toCardItemFromMovie(m) : null;
      });
      return {
        query: trimmed,
        scope,
        page: paged.page,
        totalPages: paged.totalPages,
        totalResults: paged.totalResults,
        movies: paged.results,
        tv: [],
        people: [],
      };
    }

    if (scope === 'tv') {
      const raw = await requestJson(
        '/search/tv',
        { query: trimmed, page, language, include_adult: false },
        CACHE_TTLS.search,
      );
      const paged = toPaginatedCards(raw, (entry) => {
        const t = normalizeTvSeries(entry);
        return t ? toCardItemFromTv(t) : null;
      });
      return {
        query: trimmed,
        scope,
        page: paged.page,
        totalPages: paged.totalPages,
        totalResults: paged.totalResults,
        movies: [],
        tv: paged.results,
        people: [],
      };
    }

    if (scope === 'person') {
      const raw = await requestJson(
        '/search/person',
        { query: trimmed, page, language, include_adult: false },
        CACHE_TTLS.search,
      );
      const paged = toPaginatedCards(raw, (entry) => normalizePerson(entry));
      return {
        query: trimmed,
        scope,
        page: paged.page,
        totalPages: paged.totalPages,
        totalResults: paged.totalResults,
        movies: [],
        tv: [],
        people: paged.results,
      };
    }

    // Combined multi-search returning categorized movies, TV series, and people
    const raw = await requestJson(
      '/search/multi',
      { query: trimmed, page, language, include_adult: false },
      CACHE_TTLS.search,
    );
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const results = Array.isArray(obj.results) ? obj.results : [];
    const movies: CatalogCardItem[] = [];
    const tv: CatalogCardItem[] = [];
    const people: NormalizedPerson[] = [];

    for (const entry of results) {
      if (!entry || typeof entry !== 'object') continue;
      const mediaType = (entry as Record<string, unknown>).media_type;
      if (mediaType === 'movie') {
        const m: NormalizedMovie | null = normalizeMovie(entry);
        if (m) movies.push(toCardItemFromMovie(m));
      } else if (mediaType === 'tv') {
        const t: NormalizedTvSeries | null = normalizeTvSeries(entry);
        if (t) tv.push(toCardItemFromTv(t));
      } else if (mediaType === 'person') {
        const p = normalizePerson(entry);
        if (p) people.push(p);
      }
    }

    return {
      query: trimmed,
      scope: 'all',
      page: typeof obj.page === 'number' && obj.page > 0 ? obj.page : 1,
      totalPages:
        typeof obj.total_pages === 'number' && obj.total_pages > 0
          ? Math.min(obj.total_pages, 500)
          : 1,
      totalResults:
        typeof obj.total_results === 'number' && obj.total_results >= 0
          ? obj.total_results
          : movies.length + tv.length + people.length,
      movies,
      tv,
      people,
    };
  }

  return {
    isConfigured,
    getImageConfig,
    getGenres,
    getHomeFeed,
    getMoviesList,
    discoverMovies,
    getTvList,
    discoverTv,
    getAnime,
    getMovieDetail,
    getTvDetail,
    search,
  };
}
