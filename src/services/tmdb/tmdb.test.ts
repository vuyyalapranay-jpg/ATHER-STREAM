import assert from 'node:assert/strict';
import test from 'node:test';
import { TtlRequestCache } from './cache';
import { createTmdbService, TmdbServiceError } from './client';
import {
  buildBackdropUrl,
  buildPosterUrl,
  getMediaKey,
  isLikelyAnime,
  parseMediaKey,
  sanitizeImagePath,
} from './config';
import {
  dedupeHomeSections,
  normalizeMovie,
  normalizeMovieDetail,
  normalizeTvDetail,
  normalizeTvSeries,
  toCardItemFromMovie,
  toCardItemFromTv,
} from './normalize';

test('image URL builders reject missing or unsafe paths', () => {
  assert.equal(sanitizeImagePath(null), null);
  assert.equal(sanitizeImagePath(''), null);
  assert.equal(sanitizeImagePath('javascript:alert(1)'), null);
  assert.equal(sanitizeImagePath('/../secret.jpg'), null);
  assert.equal(buildPosterUrl(null), null);
  assert.equal(buildBackdropUrl(undefined), null);
  assert.equal(
    buildPosterUrl('/abc123.jpg', 'w500'),
    'https://image.tmdb.org/t/p/w500/abc123.jpg',
  );
  assert.equal(
    buildBackdropUrl('/wide_frame.webp', 'w1280'),
    'https://image.tmdb.org/t/p/w1280/wide_frame.webp',
  );
});

test('anime classifier never marks live-action Japanese titles as anime', () => {
  // Japanese live-action drama (no Animation genre 16)
  assert.equal(
    isLikelyAnime({ genreIds: [18, 80], originalLanguage: 'ja', originCountry: ['JP'] }),
    false,
  );
  // Japanese animation feature
  assert.equal(
    isLikelyAnime({ genreIds: [16, 18, 14], originalLanguage: 'ja', originCountry: ['JP'] }),
    true,
  );
  // Explicit anime keyword with Animation genre even with non-ja primary language
  assert.equal(
    isLikelyAnime({ genreIds: [16, 28], originalLanguage: 'en', keywordIds: [210024] }),
    true,
  );
  // Western animation without anime keyword
  assert.equal(
    isLikelyAnime({ genreIds: [16, 35], originalLanguage: 'en', originCountry: ['US'] }),
    false,
  );
});

test('movie and TV identifiers stay distinguishable via mediaType and key', () => {
  const movie = normalizeMovie({
    id: 42,
    title: 'Sample Film',
    original_title: 'Sample Film',
    overview: 'Overview text',
    poster_path: '/film.jpg',
    backdrop_path: null,
    release_date: '2024-05-01',
    genre_ids: [18],
    vote_average: 7.84,
    vote_count: 1200,
    original_language: 'en',
    popularity: 50,
  });
  const tv = normalizeTvSeries({
    id: 42,
    name: 'Sample Series',
    original_name: 'Sample Series',
    overview: 'Series overview',
    poster_path: '/series.jpg',
    backdrop_path: '/series_bg.jpg',
    first_air_date: '2023-09-10',
    genre_ids: [18, 9648],
    vote_average: 8.31,
    vote_count: 900,
    original_language: 'en',
    popularity: 60,
    origin_country: ['GB'],
    number_of_seasons: 2,
    number_of_episodes: 16,
  });

  assert.ok(movie && tv);
  const movieCard = toCardItemFromMovie(movie);
  const tvCard = toCardItemFromTv(tv);

  assert.equal(movieCard.key, getMediaKey('movie', 42));
  assert.equal(tvCard.key, getMediaKey('tv', 42));
  assert.notEqual(movieCard.key, tvCard.key);
  assert.deepEqual(parseMediaKey('tv:42'), { mediaType: 'tv', id: 42 });
  assert.equal(parseMediaKey('invalid:abc'), null);
  assert.equal(movie.voteAverage, 7.8);
  assert.equal(tv.numberOfSeasons, 2);
});

test('normalizeMovieDetail and normalizeTvDetail preserve credits, seasons, and providers', () => {
  const movieDetail = normalizeMovieDetail(
    {
      id: 100,
      title: 'Test Movie',
      original_title: 'Test Movie Original',
      tagline: 'A tagline',
      overview: 'Deep story',
      poster_path: '/p.jpg',
      backdrop_path: '/b.jpg',
      release_date: '2024-03-01',
      runtime: 142,
      status: 'Released',
      vote_average: 8.15,
      vote_count: 4500,
      original_language: 'fr',
      popularity: 88,
      budget: 10000000,
      revenue: 50000000,
      genres: [{ id: 18, name: 'Drama' }],
      production_companies: [{ id: 1, name: 'Studio A', logo_path: null, origin_country: 'FR' }],
      production_countries: [{ iso_3166_1: 'FR', name: 'France' }],
      spoken_languages: [{ iso_639_1: 'fr', english_name: 'French', name: 'Français' }],
      credits: {
        cast: [{ id: 11, name: 'Actor One', character: 'Lead', profile_path: '/a.jpg', order: 0 }],
        crew: [{ id: 21, name: 'Director One', job: 'Director', department: 'Directing', profile_path: null }],
      },
      'watch/providers': {
        results: {
          US: {
            link: 'https://www.themoviedb.org/movie/100/watch?locale=US',
            flatrate: [{ provider_id: 11, provider_name: 'MUBI', logo_path: '/m.png', display_priority: 1 }],
          },
        },
      },
    },
    'US',
  );

  assert.ok(movieDetail);
  assert.equal(movieDetail.director?.name, 'Director One');
  assert.equal(movieDetail.cast[0]?.name, 'Actor One');
  assert.equal(movieDetail.watchProviders?.flatrate[0]?.providerName, 'MUBI');
  // Non-requested region returns null (never assumes cross-region availability)
  const jpDetail = normalizeMovieDetail({ id: 100, title: 'Test', 'watch/providers': { results: { US: { flatrate: [{ provider_id: 1, provider_name: 'MUBI' }] } } } }, 'JP');
  assert.equal(jpDetail?.watchProviders, null);

  const tvDetail = normalizeTvDetail(
    {
      id: 200,
      name: 'Test Show',
      original_name: 'Test Show',
      first_air_date: '2022-01-10',
      last_air_date: '2024-02-15',
      number_of_seasons: 2,
      number_of_episodes: 18,
      genres: [{ id: 16, name: 'Animation' }],
      original_language: 'ja',
      origin_country: ['JP'],
      seasons: [
        { id: 2, season_number: 2, name: 'Season 2', episode_count: 10, air_date: '2024-01-01', overview: '', poster_path: null },
        { id: 1, season_number: 1, name: 'Season 1', episode_count: 8, air_date: '2022-01-10', overview: '', poster_path: null },
      ],
    },
    'US',
  );
  assert.ok(tvDetail);
  assert.equal(tvDetail.isAnime, true);
  assert.equal(tvDetail.seasons[0]?.seasonNumber, 1);
  assert.equal(tvDetail.seasons[1]?.episodeCount, 10);
});

test('dedupeHomeSections minimizes duplicate cards across rails', () => {
  const mk = (id: number) =>
    toCardItemFromMovie(normalizeMovie({ id, title: `M${id}`, release_date: '2024-01-01', genre_ids: [18] })!);
  const result = dedupeHomeSections(
    {
      trending: [mk(1), mk(2), mk(3)],
      popularMovies: [mk(1), mk(2), mk(4), mk(5)],
      popularTv: [mk(6)],
      nowPlaying: [mk(7)],
      upcoming: [mk(8)],
      topRated: [mk(9)],
      popularAnimeMovies: [mk(10)],
      popularAnimeSeries: [mk(11)],
    },
    12,
    2,
  );
  assert.deepEqual(
    result.popularMovies.map((i) => i.id),
    [4, 5],
  );
});

test('TtlRequestCache deduplicates concurrent calls and bounds size', async () => {
  const cache = new TtlRequestCache(2);
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 15));
    return `val-${calls}`;
  };

  const [a, b] = await Promise.all([
    cache.getOrFetch('k1', 1000, fetcher),
    cache.getOrFetch('k1', 1000, fetcher),
  ]);
  assert.equal(a, 'val-1');
  assert.equal(b, 'val-1');
  assert.equal(calls, 1);

  cache.set('k2', 'v2', 1000);
  cache.set('k3', 'v3', 1000);
  assert.equal(cache.size, 2);
});

test('TMDB service returns MISSING_API_TOKEN cleanly without faking data', async () => {
  const service = createTmdbService({ apiReadAccessToken: '' });
  assert.equal(service.isConfigured(), false);
  await assert.rejects(
    () => service.getHomeFeed('US', 'en-US'),
    (error: unknown) => error instanceof TmdbServiceError && error.code === 'MISSING_API_TOKEN' && error.status === 503,
  );
});

test('TMDB service attaches Bearer token server-side and maps upstream errors accurately', async () => {
  let seenAuth = '';
  const service = createTmdbService({
    apiReadAccessToken: 'test-token-value',
    fetchImpl: async (input, init) => {
      const headers = new Headers(init?.headers);
      seenAuth = headers.get('Authorization') ?? '';
      const urlStr = String(input);
      if (urlStr.includes('/movie/999')) {
        return new Response(JSON.stringify({ status_message: 'Not found' }), { status: 404 });
      }
      if (urlStr.includes('/movie/429')) {
        return new Response(JSON.stringify({}), { status: 429, headers: { 'Retry-After': '10' } });
      }
      return new Response(JSON.stringify({ page: 1, total_pages: 1, total_results: 1, results: [{ id: 10, title: 'Live Test Film', release_date: '2025-01-01', genre_ids: [18] }] }), { status: 200 });
    },
  });

  const list = await service.getMoviesList('popular', { page: 1, region: 'US', language: 'en-US' });
  assert.equal(seenAuth, 'Bearer test-token-value');
  assert.equal(list.results[0]?.title, 'Live Test Film');
  assert.equal(JSON.stringify(list).includes('test-token-value'), false);

  await assert.rejects(
    () => service.getMovieDetail(999, 'US', 'en-US'),
    (error: unknown) => error instanceof TmdbServiceError && error.code === 'NOT_FOUND',
  );
  await assert.rejects(
    () => service.getMovieDetail(429, 'US', 'en-US'),
    (error: unknown) => error instanceof TmdbServiceError && error.code === 'RATE_LIMITED',
  );
});
