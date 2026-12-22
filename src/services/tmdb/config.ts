import type { CuratedProgramConfig, MediaType, TmdbImageConfig } from '../../types/tmdb';

/**
 * Default TMDB image configuration matching official TMDB /configuration response.
 * Updated dynamically from /api/tmdb/config when credentials are active.
 */
export const DEFAULT_IMAGE_CONFIG: TmdbImageConfig = {
  baseUrl: 'https://image.tmdb.org/t/p/',
  secureBaseUrl: 'https://image.tmdb.org/t/p/',
  posterSizes: ['w185', 'w342', 'w500', 'w780', 'original'],
  backdropSizes: ['w780', 'w1280', 'original'],
  profileSizes: ['w185', 'h632', 'original'],
};

/**
 * Configurable anime classification rules.
 * IMPORTANT: Never classifies every Japanese-language title as anime automatically.
 * A title is classified as anime when it is explicitly tagged with TMDB's Animation
 * genre (16) AND originates from Japan / Japanese language, OR carries an explicit
 * anime keyword ID from the configured allowlist.
 */
export const ANIME_CLASSIFICATION_CONFIG = {
  animationGenreId: 16,
  primaryLanguages: ['ja'] as const,
  primaryCountries: ['JP'] as const,
  animeKeywordIds: [210024, 287501] as const, // TMDB: "anime", "based on manga"
  excludedGenresForDefaultDiscovery: [] as number[],
};

export interface AnimeCandidate {
  genreIds: number[];
  originalLanguage: string;
  originCountry?: string[];
  keywordIds?: number[];
}

export function isLikelyAnime(candidate: AnimeCandidate): boolean {
  const hasAnimation = candidate.genreIds.includes(ANIME_CLASSIFICATION_CONFIG.animationGenreId);
  const hasJapaneseLang = ANIME_CLASSIFICATION_CONFIG.primaryLanguages.includes(
    candidate.originalLanguage.toLowerCase() as 'ja',
  );
  const hasJapaneseOrigin =
    Array.isArray(candidate.originCountry) &&
    candidate.originCountry.some((code) =>
      ANIME_CLASSIFICATION_CONFIG.primaryCountries.includes(code.toUpperCase() as 'JP'),
    );
  const hasAnimeKeyword =
    Array.isArray(candidate.keywordIds) &&
    candidate.keywordIds.some((id) =>
      (ANIME_CLASSIFICATION_CONFIG.animeKeywordIds as readonly number[]).includes(id),
    );

  // Explicit anime keyword with animation genre qualifies regardless of dub/co-production language
  if (hasAnimation && hasAnimeKeyword) return true;
  // Japanese animation qualifies; live-action Japanese films/dramas do NOT
  if (hasAnimation && (hasJapaneseLang || hasJapaneseOrigin)) return true;
  return false;
}

const SAFE_IMAGE_PATH_RE = /^\/[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp)$/i;

export function sanitizeImagePath(path: string | null | undefined): string | null {
  if (!path || typeof path !== 'string') return null;
  const trimmed = path.trim();
  return SAFE_IMAGE_PATH_RE.test(trimmed) ? trimmed : null;
}

export function buildTmdbImageUrl(
  config: TmdbImageConfig | null | undefined,
  path: string | null | undefined,
  size: string,
): string | null {
  const safePath = sanitizeImagePath(path);
  if (!safePath) return null;
  const base = config?.secureBaseUrl || DEFAULT_IMAGE_CONFIG.secureBaseUrl;
  return `${base}${size}${safePath}`;
}

export function buildPosterUrl(
  path: string | null | undefined,
  size: 'w185' | 'w342' | 'w500' | 'w780' | 'original' = 'w500',
  config?: TmdbImageConfig | null,
): string | null {
  return buildTmdbImageUrl(config, path, size);
}

export function buildBackdropUrl(
  path: string | null | undefined,
  size: 'w780' | 'w1280' | 'original' = 'w1280',
  config?: TmdbImageConfig | null,
): string | null {
  return buildTmdbImageUrl(config, path, size);
}

export function buildProfileUrl(
  path: string | null | undefined,
  size: 'w185' | 'h632' | 'original' = 'w185',
  config?: TmdbImageConfig | null,
): string | null {
  return buildTmdbImageUrl(config, path, size);
}

export function buildProviderLogoUrl(
  path: string | null | undefined,
  config?: TmdbImageConfig | null,
): string | null {
  return buildTmdbImageUrl(config, path, 'w92');
}

export function getMediaKey(mediaType: MediaType, id: number): string {
  return `${mediaType}:${id}`;
}

export function parseMediaKey(key: string): { mediaType: MediaType; id: number } | null {
  const match = /^(movie|tv):(\d+)$/.exec(key);
  if (!match) return null;
  const id = Number(match[2]);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return { mediaType: match[1] as MediaType, id };
}

export const WORLDWIDE_REGIONS: Array<{ code: string; label: string }> = [
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'IN', label: 'India' },
  { code: 'AU', label: 'Australia' },
  { code: 'FR', label: 'France' },
  { code: 'DE', label: 'Germany' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
  { code: 'BR', label: 'Brazil' },
  { code: 'ES', label: 'Spain' },
  { code: 'IT', label: 'Italy' },
];

export const DISPLAY_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'fr-FR', label: 'Français' },
  { code: 'de-DE', label: 'Deutsch' },
  { code: 'es-ES', label: 'Español' },
  { code: 'ja-JP', label: '日本語' },
  { code: 'ko-KR', label: '한국어' },
  { code: 'hi-IN', label: 'हिन्दी' },
];

/**
 * Dynamic TMDB-powered editorial discovery programs for the Collections page.
 * Zero hardcoded movie lists — each program queries live TMDB discover endpoints.
 */
export const CURATED_PROGRAMS: CuratedProgramConfig[] = [
  {
    id: 'acclaimed-cinema',
    title: 'Acclaimed Cinema',
    subtitle: 'Critically Revered',
    description:
      'High-consensus feature films selected dynamically by TMDB rating and established audience volume.',
    mediaType: 'movie',
    query: { sortBy: 'vote_average.desc', minVoteCount: 1500 },
  },
  {
    id: 'nocturnal-thrillers',
    title: 'Nocturnal Thrillers',
    subtitle: 'Suspense & Noir',
    description:
      'Crime, mystery, and measured suspense features curated via live TMDB genre discovery.',
    mediaType: 'movie',
    query: { genreIds: [53, 9648], sortBy: 'popularity.desc', minVoteCount: 300 },
  },
  {
    id: 'speculative-horizons',
    title: 'Speculative Horizons',
    subtitle: 'Science Fiction',
    description:
      'Contemporary and classic science fiction visions pulled directly from TMDB.',
    mediaType: 'movie',
    query: { genreIds: [878], sortBy: 'vote_average.desc', minVoteCount: 1000 },
  },
  {
    id: 'theatrical-anime',
    title: 'Theatrical Anime',
    subtitle: 'Japanese Animation',
    description:
      'Feature-length anime filtered using TMDB animation genre, language, and anime keyword rules.',
    mediaType: 'anime',
    query: { animeMode: 'popular' },
  },
  {
    id: 'prestige-television',
    title: 'Prestige Television',
    subtitle: 'Long-Form Drama',
    description:
      'Top-rated serialized dramas across global networks sourced live from TMDB.',
    mediaType: 'tv',
    query: { genreIds: [18], sortBy: 'vote_average.desc', minVoteCount: 600 },
  },
  {
    id: 'world-cinema-voices',
    title: 'International Voices',
    subtitle: 'Korean Cinema',
    description:
      'Acclaimed Korean-language films demonstrating worldwide discovery beyond English catalogs.',
    mediaType: 'movie',
    query: { originalLanguage: 'ko', sortBy: 'vote_average.desc', minVoteCount: 250 },
  },
];
