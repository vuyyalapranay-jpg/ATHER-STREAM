import type {
  CastMember,
  CatalogCardItem,
  CountryRecord,
  CrewMember,
  GenreRecord,
  HomeFeedSections,
  LanguageRecord,
  MovieDetail,
  NormalizedMovie,
  NormalizedPerson,
  NormalizedTvSeries,
  ProductionCompany,
  SeasonSummary,
  TmdbImageConfig,
  TvSeriesDetail,
  WatchProviderEntry,
  WatchProviderRegionResult,
} from '../../types/tmdb';
import {
  DEFAULT_IMAGE_CONFIG,
  getMediaKey,
  isLikelyAnime,
  sanitizeImagePath,
} from './config';

type RawRecord = Record<string, unknown>;

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is number => typeof item === 'number' && Number.isFinite(item));
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function extractYear(dateStr: string): string {
  if (!dateStr || dateStr.length < 4) return '—';
  const year = dateStr.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : '—';
}

export function normalizeImageConfig(raw: unknown): TmdbImageConfig {
  const images = (raw && typeof raw === 'object' ? (raw as RawRecord).images : null) as
    | RawRecord
    | null;
  if (!images) return DEFAULT_IMAGE_CONFIG;

  const baseUrl = asString(images.base_url, DEFAULT_IMAGE_CONFIG.baseUrl);
  const rawSecure = asString(images.secure_base_url, DEFAULT_IMAGE_CONFIG.secureBaseUrl);
  const secureBaseUrl = rawSecure.startsWith('https://')
    ? rawSecure
    : DEFAULT_IMAGE_CONFIG.secureBaseUrl;

  const posterSizes = asStringArray(images.poster_sizes);
  const backdropSizes = asStringArray(images.backdrop_sizes);
  const profileSizes = asStringArray(images.profile_sizes);

  return {
    baseUrl,
    secureBaseUrl,
    posterSizes: posterSizes.length ? posterSizes : DEFAULT_IMAGE_CONFIG.posterSizes,
    backdropSizes: backdropSizes.length ? backdropSizes : DEFAULT_IMAGE_CONFIG.backdropSizes,
    profileSizes: profileSizes.length ? profileSizes : DEFAULT_IMAGE_CONFIG.profileSizes,
  };
}

export function normalizeGenres(raw: unknown): GenreRecord[] {
  const list = raw && typeof raw === 'object' ? (raw as RawRecord).genres : null;
  if (!Array.isArray(list)) return [];
  return list
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const id = asNumber(obj.id, 0);
      const name = asString(obj.name).trim();
      if (id <= 0 || !name) return null;
      return { id, name };
    })
    .filter((item): item is GenreRecord => item !== null);
}

export function normalizeMovie(raw: unknown, keywordIds: number[] = []): NormalizedMovie | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawRecord;
  const id = asNumber(obj.id, 0);
  if (id <= 0) return null;

  const genreIds = asNumberArray(obj.genre_ids);
  const originalLanguage = asString(obj.original_language, 'en');

  return {
    id,
    mediaType: 'movie',
    title: asString(obj.title, asString(obj.original_title, 'Untitled')),
    originalTitle: asString(obj.original_title, asString(obj.title, '')),
    overview: asString(obj.overview),
    posterPath: sanitizeImagePath(asNullableString(obj.poster_path)),
    backdropPath: sanitizeImagePath(asNullableString(obj.backdrop_path)),
    releaseDate: asString(obj.release_date),
    genreIds,
    voteAverage: Math.round(asNumber(obj.vote_average) * 10) / 10,
    voteCount: Math.max(0, Math.floor(asNumber(obj.vote_count))),
    originalLanguage,
    popularity: asNumber(obj.popularity),
    adult: Boolean(obj.adult),
    isAnime: isLikelyAnime({ genreIds, originalLanguage, keywordIds }),
  };
}

export function normalizeTvSeries(
  raw: unknown,
  keywordIds: number[] = [],
): NormalizedTvSeries | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawRecord;
  const id = asNumber(obj.id, 0);
  if (id <= 0) return null;

  const genreIds = asNumberArray(obj.genre_ids);
  const originalLanguage = asString(obj.original_language, 'en');
  const originCountry = asStringArray(obj.origin_country);

  return {
    id,
    mediaType: 'tv',
    name: asString(obj.name, asString(obj.original_name, 'Untitled')),
    originalName: asString(obj.original_name, asString(obj.name, '')),
    overview: asString(obj.overview),
    posterPath: sanitizeImagePath(asNullableString(obj.poster_path)),
    backdropPath: sanitizeImagePath(asNullableString(obj.backdrop_path)),
    firstAirDate: asString(obj.first_air_date),
    genreIds,
    voteAverage: Math.round(asNumber(obj.vote_average) * 10) / 10,
    voteCount: Math.max(0, Math.floor(asNumber(obj.vote_count))),
    originalLanguage,
    popularity: asNumber(obj.popularity),
    originCountry,
    numberOfSeasons: asNullableNumber(obj.number_of_seasons),
    numberOfEpisodes: asNullableNumber(obj.number_of_episodes),
    isAnime: isLikelyAnime({ genreIds, originalLanguage, originCountry, keywordIds }),
  };
}

export function normalizePerson(raw: unknown): NormalizedPerson | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawRecord;
  const id = asNumber(obj.id, 0);
  if (id <= 0) return null;

  const knownFor = Array.isArray(obj.known_for)
    ? obj.known_for
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return '';
          const rec = entry as RawRecord;
          return asString(rec.title, asString(rec.name, '')).trim();
        })
        .filter(Boolean)
        .slice(0, 3)
    : [];

  return {
    id,
    mediaType: 'person',
    name: asString(obj.name, 'Unknown'),
    originalName: asString(obj.original_name, asString(obj.name, 'Unknown')),
    profilePath: sanitizeImagePath(asNullableString(obj.profile_path)),
    knownForDepartment: asString(obj.known_for_department, 'Acting'),
    popularity: asNumber(obj.popularity),
    knownForTitles: knownFor,
  };
}

export function toCardItemFromMovie(movie: NormalizedMovie): CatalogCardItem {
  return {
    key: getMediaKey('movie', movie.id),
    id: movie.id,
    mediaType: 'movie',
    title: movie.title,
    originalTitle: movie.originalTitle,
    overview: movie.overview,
    posterPath: movie.posterPath,
    backdropPath: movie.backdropPath,
    date: movie.releaseDate,
    year: extractYear(movie.releaseDate),
    genreIds: movie.genreIds,
    voteAverage: movie.voteAverage,
    voteCount: movie.voteCount,
    originalLanguage: movie.originalLanguage,
    popularity: movie.popularity,
    isAnime: movie.isAnime,
  };
}

export function toCardItemFromTv(series: NormalizedTvSeries): CatalogCardItem {
  return {
    key: getMediaKey('tv', series.id),
    id: series.id,
    mediaType: 'tv',
    title: series.name,
    originalTitle: series.originalName,
    overview: series.overview,
    posterPath: series.posterPath,
    backdropPath: series.backdropPath,
    date: series.firstAirDate,
    year: extractYear(series.firstAirDate),
    genreIds: series.genreIds,
    voteAverage: series.voteAverage,
    voteCount: series.voteCount,
    originalLanguage: series.originalLanguage,
    popularity: series.popularity,
    isAnime: series.isAnime,
    numberOfSeasons: series.numberOfSeasons,
    numberOfEpisodes: series.numberOfEpisodes,
    originCountry: series.originCountry,
  };
}

function normalizeCast(rawCredits: unknown, limit = 16): CastMember[] {
  const cast = rawCredits && typeof rawCredits === 'object' ? (rawCredits as RawRecord).cast : null;
  if (!Array.isArray(cast)) return [];
  return cast
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const id = asNumber(obj.id, 0);
      const name = asString(obj.name).trim();
      if (id <= 0 || !name) return null;
      return {
        id,
        name,
        character: asString(obj.character, ''),
        profilePath: sanitizeImagePath(asNullableString(obj.profile_path)),
        order: asNumber(obj.order, 999),
      };
    })
    .filter((item): item is CastMember => item !== null)
    .sort((a, b) => a.order - b.order)
    .slice(0, limit);
}

const KEY_CREW_JOBS = new Set([
  'Director',
  'Screenplay',
  'Writer',
  'Story',
  'Director of Photography',
  'Original Music Composer',
  'Music',
  'Producer',
  'Executive Producer',
  'Editor',
  'Series Composition',
]);

function normalizeCrew(rawCredits: unknown, limit = 12): CrewMember[] {
  const crew = rawCredits && typeof rawCredits === 'object' ? (rawCredits as RawRecord).crew : null;
  if (!Array.isArray(crew)) return [];
  const seen = new Set<string>();
  const out: CrewMember[] = [];
  for (const entry of crew) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as RawRecord;
    const id = asNumber(obj.id, 0);
    const name = asString(obj.name).trim();
    const job = asString(obj.job).trim();
    if (id <= 0 || !name || !job) continue;
    if (!KEY_CREW_JOBS.has(job)) continue;
    const dedupeKey = `${id}:${job}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push({
      id,
      name,
      job,
      department: asString(obj.department, ''),
      profilePath: sanitizeImagePath(asNullableString(obj.profile_path)),
    });
    if (out.length >= limit) break;
  }
  return out;
}

function normalizeProductionCompanies(raw: unknown): ProductionCompany[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const id = asNumber(obj.id, 0);
      const name = asString(obj.name).trim();
      if (id <= 0 || !name) return null;
      return {
        id,
        name,
        logoPath: sanitizeImagePath(asNullableString(obj.logo_path)),
        originCountry: asString(obj.origin_country, ''),
      };
    })
    .filter((item): item is ProductionCompany => item !== null);
}

function normalizeCountries(raw: unknown): CountryRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const iso31661 = asString(obj.iso_3166_1).trim();
      const name = asString(obj.name).trim();
      if (!iso31661 || !name) return null;
      return { iso31661, name };
    })
    .filter((item): item is CountryRecord => item !== null);
}

function normalizeLanguages(raw: unknown): LanguageRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const iso6391 = asString(obj.iso_639_1).trim();
      const englishName = asString(obj.english_name, asString(obj.name)).trim();
      if (!iso6391 || !englishName) return null;
      return { iso6391, englishName, name: asString(obj.name, englishName) };
    })
    .filter((item): item is LanguageRecord => item !== null);
}

function normalizeProviderList(raw: unknown): WatchProviderEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const obj = entry as RawRecord;
      const providerId = asNumber(obj.provider_id, 0);
      const providerName = asString(obj.provider_name).trim();
      if (providerId <= 0 || !providerName) return null;
      return {
        providerId,
        providerName,
        logoPath: sanitizeImagePath(asNullableString(obj.logo_path)),
        displayPriority: asNumber(obj.display_priority, 999),
      };
    })
    .filter((item): item is WatchProviderEntry => item !== null)
    .sort((a, b) => a.displayPriority - b.displayPriority);
}

export function normalizeWatchProviders(
  rawProviders: unknown,
  region: string,
): WatchProviderRegionResult | null {
  const results =
    rawProviders && typeof rawProviders === 'object'
      ? (rawProviders as RawRecord).results
      : null;
  if (!results || typeof results !== 'object') return null;
  const regionData = (results as RawRecord)[region.toUpperCase()];
  if (!regionData || typeof regionData !== 'object') return null;

  const obj = regionData as RawRecord;
  const rawLink = asNullableString(obj.link);
  const safeLink =
    rawLink && rawLink.startsWith('https://www.themoviedb.org/') ? rawLink : null;

  const flatrate = normalizeProviderList(obj.flatrate);
  const free = normalizeProviderList(obj.free);
  const ads = normalizeProviderList(obj.ads);
  const rent = normalizeProviderList(obj.rent);
  const buy = normalizeProviderList(obj.buy);

  if (!flatrate.length && !free.length && !ads.length && !rent.length && !buy.length) {
    return null;
  }

  return {
    region: region.toUpperCase(),
    link: safeLink,
    flatrate,
    free,
    ads,
    rent,
    buy,
  };
}

function extractMovieCertification(rawReleaseDates: unknown, region: string): string | null {
  const results =
    rawReleaseDates && typeof rawReleaseDates === 'object'
      ? (rawReleaseDates as RawRecord).results
      : null;
  if (!Array.isArray(results)) return null;

  const matchRegion =
    results.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        asString((entry as RawRecord).iso_3166_1).toUpperCase() === region.toUpperCase(),
    ) ??
    results.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        asString((entry as RawRecord).iso_3166_1).toUpperCase() === 'US',
    );

  if (!matchRegion || typeof matchRegion !== 'object') return null;
  const dates = (matchRegion as RawRecord).release_dates;
  if (!Array.isArray(dates)) return null;
  for (const d of dates) {
    if (!d || typeof d !== 'object') continue;
    const cert = asString((d as RawRecord).certification).trim();
    if (cert) return cert;
  }
  return null;
}

function extractTvContentRating(rawContentRatings: unknown, region: string): string | null {
  const results =
    rawContentRatings && typeof rawContentRatings === 'object'
      ? (rawContentRatings as RawRecord).results
      : null;
  if (!Array.isArray(results)) return null;

  const match =
    results.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        asString((entry as RawRecord).iso_3166_1).toUpperCase() === region.toUpperCase(),
    ) ??
    results.find(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        asString((entry as RawRecord).iso_3166_1).toUpperCase() === 'US',
    );
  if (!match || typeof match !== 'object') return null;
  const rating = asString((match as RawRecord).rating).trim();
  return rating || null;
}

function extractMovieList(rawList: unknown, limit = 12): CatalogCardItem[] {
  const results = rawList && typeof rawList === 'object' ? (rawList as RawRecord).results : null;
  if (!Array.isArray(results)) return [];
  return results
    .map((entry) => normalizeMovie(entry))
    .filter((item): item is NormalizedMovie => item !== null)
    .slice(0, limit)
    .map(toCardItemFromMovie);
}

function extractTvList(rawList: unknown, limit = 12): CatalogCardItem[] {
  const results = rawList && typeof rawList === 'object' ? (rawList as RawRecord).results : null;
  if (!Array.isArray(results)) return [];
  return results
    .map((entry) => normalizeTvSeries(entry))
    .filter((item): item is NormalizedTvSeries => item !== null)
    .slice(0, limit)
    .map(toCardItemFromTv);
}

export function normalizeMovieDetail(raw: unknown, region: string): MovieDetail | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawRecord;
  const id = asNumber(obj.id, 0);
  if (id <= 0) return null;

  const genres = normalizeGenres({ genres: obj.genres });
  const genreIds = genres.map((g) => g.id);
  const originalLanguage = asString(obj.original_language, 'en');
  const keywordList =
    obj.keywords && typeof obj.keywords === 'object'
      ? (obj.keywords as RawRecord).keywords
      : null;
  const keywordIds = Array.isArray(keywordList)
    ? keywordList
        .map((k) => (k && typeof k === 'object' ? asNumber((k as RawRecord).id, 0) : 0))
        .filter((k) => k > 0)
    : [];

  const crew = normalizeCrew(obj.credits, 18);
  const rawCrew =
    obj.credits && typeof obj.credits === 'object' ? (obj.credits as RawRecord).crew : null;
  let director: CrewMember | null = crew.find((c) => c.job === 'Director') ?? null;
  if (!director && Array.isArray(rawCrew)) {
    const dirRaw = rawCrew.find(
      (c) => c && typeof c === 'object' && asString((c as RawRecord).job) === 'Director',
    ) as RawRecord | undefined;
    if (dirRaw) {
      director = {
        id: asNumber(dirRaw.id, 0),
        name: asString(dirRaw.name, ''),
        job: 'Director',
        department: asString(dirRaw.department, 'Directing'),
        profilePath: sanitizeImagePath(asNullableString(dirRaw.profile_path)),
      };
    }
  }

  return {
    id,
    mediaType: 'movie',
    title: asString(obj.title, asString(obj.original_title, 'Untitled')),
    originalTitle: asString(obj.original_title, asString(obj.title, '')),
    tagline: asString(obj.tagline),
    overview: asString(obj.overview),
    posterPath: sanitizeImagePath(asNullableString(obj.poster_path)),
    backdropPath: sanitizeImagePath(asNullableString(obj.backdrop_path)),
    releaseDate: asString(obj.release_date),
    runtime: asNullableNumber(obj.runtime),
    status: asString(obj.status, 'Unknown'),
    voteAverage: Math.round(asNumber(obj.vote_average) * 10) / 10,
    voteCount: Math.max(0, Math.floor(asNumber(obj.vote_count))),
    originalLanguage,
    popularity: asNumber(obj.popularity),
    budget: Math.max(0, Math.floor(asNumber(obj.budget))),
    revenue: Math.max(0, Math.floor(asNumber(obj.revenue))),
    genres,
    productionCompanies: normalizeProductionCompanies(obj.production_companies),
    productionCountries: normalizeCountries(obj.production_countries),
    spokenLanguages: normalizeLanguages(obj.spoken_languages),
    certification: extractMovieCertification(obj.release_dates, region),
    director,
    cast: normalizeCast(obj.credits, 18),
    crew,
    recommendations: extractMovieList(obj.recommendations, 12),
    similar: extractMovieList(obj.similar, 12),
    watchProviders: normalizeWatchProviders(obj['watch/providers'], region),
    isAnime: isLikelyAnime({ genreIds, originalLanguage, keywordIds }),
  };
}

export function normalizeTvDetail(raw: unknown, region: string): TvSeriesDetail | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as RawRecord;
  const id = asNumber(obj.id, 0);
  if (id <= 0) return null;

  const genres = normalizeGenres({ genres: obj.genres });
  const genreIds = genres.map((g) => g.id);
  const originalLanguage = asString(obj.original_language, 'en');
  const originCountry = asStringArray(obj.origin_country);

  const keywordList =
    obj.keywords && typeof obj.keywords === 'object'
      ? (obj.keywords as RawRecord).results
      : null;
  const keywordIds = Array.isArray(keywordList)
    ? keywordList
        .map((k) => (k && typeof k === 'object' ? asNumber((k as RawRecord).id, 0) : 0))
        .filter((k) => k > 0)
    : [];

  const seasons: SeasonSummary[] = Array.isArray(obj.seasons)
    ? obj.seasons
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const s = entry as RawRecord;
          const seasonId = asNumber(s.id, 0);
          if (seasonId <= 0) return null;
          return {
            id: seasonId,
            seasonNumber: asNumber(s.season_number, 0),
            name: asString(s.name, `Season ${asNumber(s.season_number, 0)}`),
            overview: asString(s.overview),
            airDate: asNullableString(s.air_date),
            episodeCount: Math.max(0, Math.floor(asNumber(s.episode_count))),
            posterPath: sanitizeImagePath(asNullableString(s.poster_path)),
          };
        })
        .filter((item): item is SeasonSummary => item !== null)
        .sort((a, b) => a.seasonNumber - b.seasonNumber)
    : [];

  const createdBy = Array.isArray(obj.created_by)
    ? obj.created_by
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const c = entry as RawRecord;
          const cid = asNumber(c.id, 0);
          const name = asString(c.name).trim();
          if (cid <= 0 || !name) return null;
          return {
            id: cid,
            name,
            profilePath: sanitizeImagePath(asNullableString(c.profile_path)),
          };
        })
        .filter(
          (item): item is { id: number; name: string; profilePath: string | null } => item !== null,
        )
    : [];

  return {
    id,
    mediaType: 'tv',
    name: asString(obj.name, asString(obj.original_name, 'Untitled')),
    originalName: asString(obj.original_name, asString(obj.name, '')),
    tagline: asString(obj.tagline),
    overview: asString(obj.overview),
    posterPath: sanitizeImagePath(asNullableString(obj.poster_path)),
    backdropPath: sanitizeImagePath(asNullableString(obj.backdrop_path)),
    firstAirDate: asString(obj.first_air_date),
    lastAirDate: asNullableString(obj.last_air_date),
    status: asString(obj.status, 'Unknown'),
    inProduction: Boolean(obj.in_production),
    voteAverage: Math.round(asNumber(obj.vote_average) * 10) / 10,
    voteCount: Math.max(0, Math.floor(asNumber(obj.vote_count))),
    originalLanguage,
    originCountry,
    popularity: asNumber(obj.popularity),
    numberOfSeasons: Math.max(0, Math.floor(asNumber(obj.number_of_seasons))),
    numberOfEpisodes: Math.max(0, Math.floor(asNumber(obj.number_of_episodes))),
    episodeRunTime: asNumberArray(obj.episode_run_time),
    genres,
    networks: normalizeProductionCompanies(obj.networks),
    productionCompanies: normalizeProductionCompanies(obj.production_companies),
    productionCountries: normalizeCountries(obj.production_countries),
    spokenLanguages: normalizeLanguages(obj.spoken_languages),
    createdBy,
    contentRating: extractTvContentRating(obj.content_ratings, region),
    seasons,
    cast: normalizeCast(obj.credits, 18),
    crew: normalizeCrew(obj.credits, 18),
    recommendations: extractTvList(obj.recommendations, 12),
    similar: extractTvList(obj.similar, 12),
    watchProviders: normalizeWatchProviders(obj['watch/providers'], region),
    isAnime: isLikelyAnime({ genreIds, originalLanguage, originCountry, keywordIds }),
  };
}

/**
 * Limits repetition across homepage rails while preserving real TMDB ordering.
 * Titles already showcased prominently in earlier rails are deprioritized (only
 * filled back in if a rail would otherwise fall short of `minItems`).
 */
export function dedupeHomeSections(
  raw: HomeFeedSections,
  maxPerRail = 12,
  minPerRail = 6,
): HomeFeedSections {
  const seen = new Set<string>();

  const pick = (items: CatalogCardItem[], markSeen = true): CatalogCardItem[] => {
    const unique: CatalogCardItem[] = [];
    const deferred: CatalogCardItem[] = [];
    for (const item of items) {
      if (!seen.has(item.key)) {
        unique.push(item);
        if (unique.length >= maxPerRail) break;
      } else {
        deferred.push(item);
      }
    }
    while (unique.length < Math.min(minPerRail, items.length) && deferred.length > 0) {
      const next = deferred.shift();
      if (next && !unique.some((u) => u.key === next.key)) {
        unique.push(next);
      }
    }
    if (markSeen) {
      for (const item of unique) seen.add(item.key);
    }
    return unique.slice(0, maxPerRail);
  };

  return {
    trending: pick(raw.trending),
    popularMovies: pick(raw.popularMovies),
    popularTv: pick(raw.popularTv),
    nowPlaying: pick(raw.nowPlaying),
    upcoming: pick(raw.upcoming),
    topRated: pick(raw.topRated),
    popularAnimeMovies: pick(raw.popularAnimeMovies),
    popularAnimeSeries: pick(raw.popularAnimeSeries),
  };
}
