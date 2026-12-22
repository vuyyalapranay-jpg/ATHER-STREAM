import type {
  ApiErrorPayload,
  AuthSessionResponse,
  CatalogCardItem,
  GenreRecord,
  HealthResponse,
  HomeFeedPayload,
  MovieDetail,
  PaginatedResponse,
  PersonDetail,
  RecentlyViewedEntry,
  SearchResponse,
  SearchScope,
  TmdbImageConfig,
  TvSeriesDetail,
  UserProfile,
  WatchlistEntry,
} from '../types/tmdb';
import { CACHE_TTLS, TtlRequestCache } from './tmdb/cache';

/**
 * Browser API client talking exclusively to StreamVerse's `/api/v1/*`
 * backend routes with HttpOnly cookie credentials.
 */
const clientCache = new TtlRequestCache(180);

export function getApiBaseUrl(): string {
  const raw =
    typeof import.meta !== 'undefined'
      ? ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
          ?.VITE_API_BASE_URL ?? '')
      : '';
  return raw.trim().replace(/\/+$/, '');
}

export function buildApiUrl(
  path: string,
  params?: Record<string, string | number | undefined>,
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
  const url = new URL(path, origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${url.pathname}${url.search}`;
}

export class ApiClientError extends Error {
  readonly payload: ApiErrorPayload;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.payload = payload;
  }
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function fetchApi<T>(
  path: string,
  params?: Record<string, string | number | undefined>,
  options?: {
    method?: HttpMethod;
    body?: unknown;
    signal?: AbortSignal;
    ttlMs?: number;
    skipCache?: boolean;
  },
): Promise<T> {
  const method: HttpMethod = options?.method ?? 'GET';
  const requestUrl = buildApiUrl(path, params);

  const doFetch = async (): Promise<T> => {
    let response: Response;
    const headers: Record<string, string> = { Accept: 'application/json' };
    let serializedBody: string | undefined;
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(options.body);
    }

    try {
      response = await fetch(requestUrl, {
        method,
        credentials: 'include',
        headers,
        body: serializedBody,
        signal: options?.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      throw new ApiClientError({
        code: 'NETWORK_ERROR',
        status: 0,
        message: 'Could not reach the StreamVerse backend server. Check your connection and retry.',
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
        code: errObj.code ?? (response.status === 401 ? 'UNAUTHORIZED' : 'UPSTREAM_ERROR'),
        status: errObj.status ?? response.status,
        retryAfterSeconds: errObj.retryAfterSeconds,
        message:
          errObj.message ??
          `Request failed with status ${response.status}. Please try again.`,
      });
    }

    return body as T;
  };

  if (method !== 'GET' || options?.skipCache) {
    return doFetch();
  }

  const ttlMs = options?.ttlMs ?? 120_000;
  if (options?.signal) {
    if (options.signal.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    const cached = clientCache.get<T>(requestUrl);
    if (cached !== undefined) {
      return cached;
    }
    const result = await doFetch();
    if (options.signal.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
    clientCache.set(requestUrl, result, ttlMs);
    return result;
  }

  return clientCache.getOrFetch(requestUrl, ttlMs, doFetch);
}

function normalizeWatchlistEntry(raw: unknown): WatchlistEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const snapshot = record.snapshot as CatalogCardItem | undefined;
  if (!snapshot || typeof snapshot !== 'object') return null;

  const mediaType =
    (record.mediaType as WatchlistEntry['mediaType'] | undefined) ?? snapshot.mediaType;
  const id =
    typeof record.mediaId === 'number'
      ? record.mediaId
      : typeof record.id === 'number'
        ? record.id
        : snapshot.id;
  const key =
    typeof record.key === 'string' && record.key
      ? record.key
      : typeof record.mediaKey === 'string' && record.mediaKey
        ? record.mediaKey
        : snapshot.key || `${mediaType}:${id}`;
  const addedAt =
    typeof record.addedAt === 'string' && record.addedAt
      ? record.addedAt
      : new Date().toISOString();

  return { key, id, mediaType, addedAt, snapshot };
}

function normalizeRecentlyViewedEntry(raw: unknown): RecentlyViewedEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const snapshot = record.snapshot as CatalogCardItem | undefined;
  if (!snapshot || typeof snapshot !== 'object') return null;

  const mediaType =
    (record.mediaType as RecentlyViewedEntry['mediaType'] | undefined) ?? snapshot.mediaType;
  const id =
    typeof record.mediaId === 'number'
      ? record.mediaId
      : typeof record.id === 'number'
        ? record.id
        : snapshot.id;
  const key =
    typeof record.key === 'string' && record.key
      ? record.key
      : typeof record.mediaKey === 'string' && record.mediaKey
        ? record.mediaKey
        : snapshot.key || `${mediaType}:${id}`;
  const viewedAt =
    typeof record.viewedAt === 'string' && record.viewedAt
      ? record.viewedAt
      : new Date().toISOString();
  const progressPercent =
    typeof record.progressPercent === 'number' ? record.progressPercent : undefined;

  return { key, id, mediaType, viewedAt, progressPercent, snapshot };
}

function normalizeCollectionPayload<T>(
  raw: unknown,
  keys: string[],
): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object') {
    for (const k of keys) {
      const val = (raw as Record<string, unknown>)[k];
      if (Array.isArray(val)) return val as T[];
    }
  }
  return [];
}

export const aetherApi = {
  clearCache(): void {
    clientCache.clear();
  },

  health(): Promise<HealthResponse> {
    return fetchApi<HealthResponse>('/api/v1/health', undefined, { skipCache: true });
  },

  async getConfig(): Promise<{ configured: boolean; imageConfig: TmdbImageConfig }> {
    const raw = await fetchApi<{
      configured?: boolean;
      tmdbConfigured?: boolean;
      imageConfig: TmdbImageConfig;
    }>('/api/v1/config', undefined, { ttlMs: CACHE_TTLS.config });
    return {
      configured: Boolean(raw.configured ?? raw.tmdbConfigured),
      imageConfig: raw.imageConfig,
    };
  },

  getGenres(language: string): Promise<{ movie: GenreRecord[]; tv: GenreRecord[] }> {
    return fetchApi('/api/v1/genres', { language }, { ttlMs: CACHE_TTLS.genres });
  },

  getHomeFeed(region: string, language: string): Promise<HomeFeedPayload> {
    return fetchApi('/api/v1/home', { region, language }, { ttlMs: CACHE_TTLS.home });
  },

  getMovies(params: {
    category: 'popular' | 'now_playing' | 'upcoming' | 'top_rated' | 'trending' | 'discover';
    page?: number;
    genre?: number | string;
    originalLanguage?: string;
    sort?: string;
    minVoteCount?: number;
    region: string;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi(
      `/api/v1/movies/${params.category}`,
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
    category: 'popular' | 'top_rated' | 'trending' | 'discover';
    page?: number;
    genre?: number | string;
    originalLanguage?: string;
    sort?: string;
    minVoteCount?: number;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi(
      `/api/v1/tv/${params.category}`,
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
    genre?: number | string;
    region: string;
    language: string;
  }): Promise<PaginatedResponse<CatalogCardItem>> {
    return fetchApi('/api/v1/anime', params, { ttlMs: CACHE_TTLS.list });
  },

  getMovieDetail(id: number, region: string, language: string): Promise<MovieDetail> {
    return fetchApi(
      `/api/v1/movies/${id}`,
      { region, language },
      { ttlMs: CACHE_TTLS.detail },
    );
  },

  getTvDetail(id: number, region: string, language: string): Promise<TvSeriesDetail> {
    return fetchApi(
      `/api/v1/tv/${id}`,
      { region, language },
      { ttlMs: CACHE_TTLS.detail },
    );
  },

  getPersonDetail(id: number, language?: string): Promise<PersonDetail> {
    return fetchApi(
      `/api/v1/person/${id}`,
      language ? { language } : undefined,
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
      '/api/v1/search',
      {
        q: params.query,
        type: params.scope,
        page: params.page ?? 1,
        language: params.language,
      },
      { signal, ttlMs: CACHE_TTLS.search },
    );
  },

  // --- Authentication & Profiles ---

  getMe(): Promise<AuthSessionResponse> {
    return fetchApi<AuthSessionResponse>('/api/v1/auth/me', undefined, { skipCache: true });
  },

  register(input: {
    email: string;
    password: string;
    name: string;
  }): Promise<AuthSessionResponse> {
    return fetchApi<AuthSessionResponse>('/api/v1/auth/register', undefined, {
      method: 'POST',
      body: input,
    });
  },

  login(input: { email: string; password: string }): Promise<AuthSessionResponse> {
    return fetchApi<AuthSessionResponse>('/api/v1/auth/login', undefined, {
      method: 'POST',
      body: input,
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return fetchApi<{ ok: boolean }>('/api/v1/auth/logout', undefined, {
      method: 'POST',
    });
  },

  async getProfiles(): Promise<{ profiles: UserProfile[]; activeProfileId: string | null }> {
    const raw = await fetchApi<
      { profiles?: UserProfile[]; activeProfileId?: string | null } | UserProfile[]
    >('/api/v1/profiles', undefined, { skipCache: true });
    if (Array.isArray(raw)) {
      return { profiles: raw, activeProfileId: null };
    }
    return {
      profiles: raw.profiles ?? [],
      activeProfileId: raw.activeProfileId ?? null,
    };
  },

  createProfile(input: {
    name: string;
    avatar?: string;
    isKids?: boolean;
    region?: string;
    language?: string;
    includeAdult?: boolean;
  }): Promise<{ profile: UserProfile }> {
    return fetchApi<{ profile: UserProfile }>('/api/v1/profiles', undefined, {
      method: 'POST',
      body: input,
    });
  },

  updateProfile(
    profileId: string,
    input: Partial<Pick<UserProfile, 'name' | 'avatar' | 'isKids' | 'region' | 'language' | 'includeAdult'>>,
  ): Promise<{ profile: UserProfile }> {
    return fetchApi<{ profile: UserProfile }>(
      `/api/v1/profiles/${encodeURIComponent(profileId)}`,
      undefined,
      { method: 'PATCH', body: input },
    );
  },

  deleteProfile(profileId: string): Promise<{ ok: boolean }> {
    return fetchApi<{ ok: boolean }>(
      `/api/v1/profiles/${encodeURIComponent(profileId)}`,
      undefined,
      { method: 'DELETE' },
    );
  },

  activateProfile(profileId: string): Promise<{ activeProfileId: string; profile?: UserProfile }> {
    return fetchApi<{ activeProfileId: string; profile?: UserProfile }>(
      `/api/v1/profiles/${encodeURIComponent(profileId)}/activate`,
      undefined,
      { method: 'POST' },
    );
  },

  updatePreferences(input: {
    region?: string;
    language?: string;
    includeAdult?: boolean;
  }): Promise<{
    profile?: UserProfile;
    profileId?: string;
    region: string;
    language: string;
    includeAdult?: boolean;
    isKids?: boolean;
  }> {
    return fetchApi('/api/v1/preferences', undefined, {
      method: 'PATCH',
      body: input,
    });
  },

  // --- Watchlist, Recently Viewed & Recent Searches ---

  async getWatchlist(): Promise<WatchlistEntry[]> {
    const raw = await fetchApi<unknown>('/api/v1/watchlist', undefined, { skipCache: true });
    return normalizeCollectionPayload<unknown>(raw, ['items', 'watchlist', 'results'])
      .map(normalizeWatchlistEntry)
      .filter((entry): entry is WatchlistEntry => entry !== null);
  },

  addToWatchlist(item: CatalogCardItem): Promise<{ item?: WatchlistEntry }> {
    return fetchApi('/api/v1/watchlist', undefined, {
      method: 'POST',
      body: {
        mediaKey: item.key,
        mediaId: item.id,
        mediaType: item.mediaType,
        snapshot: item,
      },
    });
  },

  removeFromWatchlist(key: string): Promise<{ ok: boolean }> {
    return fetchApi(`/api/v1/watchlist/${encodeURIComponent(key)}`, undefined, {
      method: 'DELETE',
    });
  },

  clearWatchlist(): Promise<{ ok: boolean }> {
    return fetchApi('/api/v1/watchlist', undefined, {
      method: 'DELETE',
    });
  },

  async getRecentlyViewed(): Promise<RecentlyViewedEntry[]> {
    const raw = await fetchApi<unknown>('/api/v1/recently-viewed', undefined, { skipCache: true });
    return normalizeCollectionPayload<unknown>(raw, ['items', 'recentlyViewed', 'results'])
      .map(normalizeRecentlyViewedEntry)
      .filter((entry): entry is RecentlyViewedEntry => entry !== null);
  },

  recordRecentlyViewed(
    item: CatalogCardItem,
    progressPercent = 0,
  ): Promise<{ item?: RecentlyViewedEntry }> {
    return fetchApi('/api/v1/recently-viewed', undefined, {
      method: 'POST',
      body: {
        mediaKey: item.key,
        mediaId: item.id,
        mediaType: item.mediaType,
        snapshot: item,
        progressPercent,
      },
    });
  },

  async getRecentSearches(): Promise<string[]> {
    const raw = await fetchApi<unknown>('/api/v1/recent-searches', undefined, { skipCache: true });
    const list = normalizeCollectionPayload<string | { query: string }>(raw, [
      'items',
      'searches',
      'recentSearches',
    ]);
    return list
      .map((entry) => (typeof entry === 'string' ? entry : entry.query))
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 0);
  },

  addRecentSearch(query: string): Promise<{ ok?: boolean }> {
    return fetchApi('/api/v1/recent-searches', undefined, {
      method: 'POST',
      body: { query },
    });
  },

  clearRecentSearches(): Promise<{ ok?: boolean }> {
    return fetchApi('/api/v1/recent-searches', undefined, {
      method: 'DELETE',
    });
  },
};
