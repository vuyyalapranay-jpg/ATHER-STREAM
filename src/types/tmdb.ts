export type MediaType = 'movie' | 'tv';
export type SearchScope = 'all' | 'movie' | 'tv' | 'person';

export type PageId =
  | 'discover'
  | 'movies'
  | 'series'
  | 'anime'
  | 'collections'
  | 'search'
  | 'watchlist'
  | 'profile';

export interface TmdbImageConfig {
  baseUrl: string;
  secureBaseUrl: string;
  posterSizes: string[];
  backdropSizes: string[];
  profileSizes: string[];
}

export interface GenreRecord {
  id: number;
  name: string;
}

export interface ProductionCompany {
  id: number;
  name: string;
  logoPath: string | null;
  originCountry: string;
}

export interface CountryRecord {
  iso31661: string;
  name: string;
}

export interface LanguageRecord {
  iso6391: string;
  englishName: string;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
  order: number;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profilePath: string | null;
}

export interface SeasonSummary {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  episodeCount: number;
  posterPath: string | null;
}

export interface WatchProviderEntry {
  providerId: number;
  providerName: string;
  logoPath: string | null;
  displayPriority: number;
}

export interface WatchProviderRegionResult {
  region: string;
  link: string | null;
  flatrate: WatchProviderEntry[];
  free: WatchProviderEntry[];
  ads: WatchProviderEntry[];
  rent: WatchProviderEntry[];
  buy: WatchProviderEntry[];
}

/** Normalized Movie model (distinguishable via mediaType: 'movie') */
export interface NormalizedMovie {
  id: number;
  mediaType: 'movie';
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  genreIds: number[];
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  popularity: number;
  adult: boolean;
  isAnime: boolean;
}

/** Normalized TV Series model (distinguishable via mediaType: 'tv') */
export interface NormalizedTvSeries {
  id: number;
  mediaType: 'tv';
  name: string;
  originalName: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  firstAirDate: string;
  genreIds: number[];
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  popularity: number;
  originCountry: string[];
  numberOfSeasons: number | null;
  numberOfEpisodes: number | null;
  isAnime: boolean;
}

export interface NormalizedPerson {
  id: number;
  mediaType: 'person';
  name: string;
  originalName: string;
  profilePath: string | null;
  knownForDepartment: string;
  popularity: number;
  knownForTitles: string[];
}

export interface PersonDetail {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string;
  profilePath: string | null;
  profileUrl: string | null;
  popularity: number;
  credits: CatalogCardItem[];
}

/** Unified display card retaining strict mediaType + id discrimination */
export interface CatalogCardItem {
  key: string; // e.g. "movie:693134" or "tv:100088"
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  date: string;
  year: string;
  genreIds: number[];
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  popularity: number;
  isAnime: boolean;
  numberOfSeasons?: number | null;
  numberOfEpisodes?: number | null;
  originCountry?: string[];
}

export interface MovieDetail {
  id: number;
  mediaType: 'movie';
  title: string;
  originalTitle: string;
  tagline: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string;
  runtime: number | null;
  status: string;
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  popularity: number;
  budget: number;
  revenue: number;
  genres: GenreRecord[];
  productionCompanies: ProductionCompany[];
  productionCountries: CountryRecord[];
  spokenLanguages: LanguageRecord[];
  certification: string | null;
  director: CrewMember | null;
  cast: CastMember[];
  crew: CrewMember[];
  recommendations: CatalogCardItem[];
  similar: CatalogCardItem[];
  watchProviders: WatchProviderRegionResult | null;
  isAnime: boolean;
}

export interface TvSeriesDetail {
  id: number;
  mediaType: 'tv';
  name: string;
  originalName: string;
  tagline: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  firstAirDate: string;
  lastAirDate: string | null;
  status: string;
  inProduction: boolean;
  voteAverage: number;
  voteCount: number;
  originalLanguage: string;
  originCountry: string[];
  popularity: number;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  episodeRunTime: number[];
  genres: GenreRecord[];
  networks: ProductionCompany[];
  productionCompanies: ProductionCompany[];
  productionCountries: CountryRecord[];
  spokenLanguages: LanguageRecord[];
  createdBy: Array<{ id: number; name: string; profilePath: string | null }>;
  contentRating: string | null;
  seasons: SeasonSummary[];
  cast: CastMember[];
  crew: CrewMember[];
  recommendations: CatalogCardItem[];
  similar: CatalogCardItem[];
  watchProviders: WatchProviderRegionResult | null;
  isAnime: boolean;
}

export interface PaginatedResponse<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export type ApiErrorCode =
  | 'MISSING_API_TOKEN'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_EXISTS'
  | 'NOT_FOUND'
  | 'PROFILE_NOT_FOUND'
  | 'LAST_PROFILE'
  | 'RATE_LIMITED'
  | 'INVALID_INPUT'
  | 'INVALID_MEDIA_KEY'
  | 'INVALID_QUERY'
  | 'CONFLICT'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR';

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  status: number;
  retryAfterSeconds?: number;
}

export interface HomeFeedSections {
  trending: CatalogCardItem[];
  popularMovies: CatalogCardItem[];
  popularTv: CatalogCardItem[];
  nowPlaying: CatalogCardItem[];
  upcoming: CatalogCardItem[];
  topRated: CatalogCardItem[];
  popularAnimeMovies: CatalogCardItem[];
  popularAnimeSeries: CatalogCardItem[];
}

export interface HomeFeedPayload {
  region: string;
  language: string;
  imageConfig: TmdbImageConfig;
  hero: CatalogCardItem[];
  sections: HomeFeedSections;
  genres: {
    movie: GenreRecord[];
    tv: GenreRecord[];
  };
  fetchedAt: string;
}

export interface SearchResponse {
  query: string;
  scope: SearchScope;
  page: number;
  totalPages: number;
  totalResults: number;
  movies: CatalogCardItem[];
  tv: CatalogCardItem[];
  people: NormalizedPerson[];
}

export interface HealthResponse {
  ok: boolean;
  tmdbConfigured: boolean;
  mode: 'live' | 'unconfigured';
  imageBaseUrl: string;
}

export interface WatchlistEntry {
  key: string;
  id: number;
  mediaType: MediaType;
  addedAt: string;
  snapshot: CatalogCardItem;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  userId?: string;
  name: string;
  avatar?: string | null;
  isKids: boolean;
  region: string;
  language: string;
  includeAdult: boolean;
  createdAt?: string;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  user: AuthUser | null;
  activeProfileId: string | null;
  profiles: UserProfile[];
}

export interface RecentlyViewedEntry {
  key: string;
  id: number;
  mediaType: MediaType;
  viewedAt: string;
  progressPercent?: number;
  snapshot: CatalogCardItem;
}

export interface DetailTarget {
  mediaType: MediaType;
  id: number;
  seed?: CatalogCardItem;
}

export interface CuratedProgramConfig {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  mediaType: 'movie' | 'tv' | 'anime';
  query: {
    genreIds?: number[];
    originalLanguage?: string;
    sortBy?: string;
    minVoteCount?: number;
    animeMode?: 'popular' | 'recent';
  };
}
