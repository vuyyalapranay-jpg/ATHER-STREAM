import type {
  ApiErrorPayload,
  CatalogCardItem,
  GenreRecord,
  HealthResponse,
  HomeFeedPayload,
  MovieDetail,
  PaginatedResponse,
  SearchResponse,
  SearchScope,
  TmdbImageConfig,
  TvSeriesDetail,
} from '../types/tmdb';
import { CACHE_TTLS, TtlRequestCache } from './tmdb/cache';

/**
 * Browser API client talking exclusively to AetherStream's own `/api/tmdb/*`
 * backend proxy routes. Never calls TMDB directly and never sees API credentials.
 */
const clientCache = new TtlRequestCache(180);

export class ApiClientError extends Error {
  readonly payload: ApiErrorPayload;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.payload = payload;
  }
}

async function fetchApi<T>(
  path: string,
  params?: Record<string, string | number | undefined>,
  options?: { signal?: AbortSignal; ttlMs?: number; skipCache?: boolean },
): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const doFetch = async (): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(`${url.pathname}${url.search}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: options?.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      throw new ApiClientError({
        code: 'NETWORK_ERROR',
        status: 0,
        message: 'Could not reach the AetherStream server. Check your connection and retry.',
      });
    }

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const errObj =
        body && typeof body === 'object' && 'error' in body
          ? ((body as { error: Partial<ApiErrorPayload> }).error ?? {})
          : {};
      throw new ApiClientError({
        code: errObj.code ?? 'UPSTREAM_ERROR',
        status: errObj.status ?? response.status,
        retryAfterSeconds: errObj.retryAfterSeconds,
        message:
          errObj.message ??
          `Request failed with status ${response.status}. Please try again.`,
      });
    }

    return body as T;
  };

  if (options?.skipCache || options?.signal) {
    return doFetch();
  }

  return clientCache.getOrFetch(`${url.pathname}${url.search}`, options?.ttlMs ?? 120_000, doFetch);
}

export const aetherApi = {
  clearCache(): void {
    clientCache.clear();
  },

  health(): Promise<HealthResponse> {
    return fetchApi<HealthResponse>('/api/health', undefined, { skipCache: true });
  },

  getConfig(): Promise<{ configured: boolean; imageConfig: TmdbImageConfig }> {
    return fetchApi('/api/tmdb/config', undefined, { ttlMs: CACHE_TTLS.config });
  },

  getGenres(language: string): Promise<{ movie: GenreRecord[]; tv: GenreRecord[] }> {
    return fetchApi('/api/tmdb/genres', { language }, { ttlMs: CACHE_TTLS.genres });
  },

  getHomeFeed(region: string, language: string): Promise<HomeFeedPayload> {
    return fetchApi('/api/tmdb/home', { region, language }, { ttlMs: CACHE_TTLS.home });
  },

  getMovies(params: {
    category: 'popular' | 'now_playing' | 'upcoming' | 'top_rated' | 'discover';
    page?: number;
    genre?: number;
    originalLanguage?: string;
    sort?: string;
    minVoteCount?: number;
    region: string;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi(
      `/api/tmdb/movies/${params.category}`,
      {
        page: params.page ?? 1,
        genre: params.genre,
        originalLanguage: params.originalLanguage,
        sort: params.sort,
        minVoteCount: params.minVoteCount,
        region: params.region,
        language: params.language,
      },
      { ttlMs: CACHE_TTLS.list },
    );
  },

  getTv(params: {
    category: 'popular' | 'top_rated' | 'discover';
    page?: number;
    genre?: number;
    originalLanguage?: string;
    sort?: string;
    minVoteCount?: number;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi(
      `/api/tmdb/tv/${params.category}`,
      {
        page: params.page ?? 1,
        genre: params.genre,
        originalLanguage: params.originalLanguage,
        sort: params.sort,
        minVoteCount: params.minVoteCount,
        language: params.language,
      },
      { ttlMs: CACHE_TTLS.list },
    );
  },

  getAnime(params: {
    kind: 'movie' | 'tv';
    mode: 'popular' | 'recent';
    page?: number;
    genre?: number;
    region: string;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi('/api/tmdb/anime', params, { ttlMs: CACHE_TTLS.list });
  },

  getMovieDetail(id: number, region: string, language: string): Promise<MovieDetail> {
    return fetchApi(
      `/api/tmdb/movie/${id}`,
      { region, language },
      { ttlMs: CACHE_TTLS.detail },
    );
  },

  getTvDetail(id: number, region: string, language: string): Promise<TvSeriesDetail> {
    return fetchApi(
      `/api/tmdb/tv/${id}`,
      { region, language },
      { ttlMs: CACHE_TTLS.detail },
    );
  },

  search(
    params: {
      query: string;
      scope: SearchScope;
      page?: number;
      language: string;
    },
    signal?: AbortSignal,
  ): Promise<SearchResponse> {
    return fetchApi(
      '/api/tmdb/search',
      {
        q: params.query,
        type: params.scope,
        page: params.page ?? 1,
        language: params.language,
      },
      { signal, ttlMs: CACHE_TTLS.search },
    );
  },
};
