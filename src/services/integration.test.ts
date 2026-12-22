import assert from 'node:assert/strict';
import test from 'node:test';
import { aetherApi, buildApiUrl } from './api';
import { buildUrlHash, parseUrlHash } from './urlState';

test('buildApiUrl formats query params cleanly and omits undefined values', () => {
  const url = buildApiUrl('/api/v1/movies/discover', {
    page: 2,
    genre: '18,53',
    sort: undefined,
    region: 'US',
  });
  assert.equal(url, '/api/v1/movies/discover?page=2&genre=18%2C53&region=US');
});

test('aetherApi maps catalog, detail, and auth endpoints to /api/v1/* with credentials: include', async () => {
  const calls: Array<{ url: string; method: string; credentials?: RequestCredentials; body?: string }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      credentials: init?.credentials,
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    return new Response(
      JSON.stringify({
        ok: true,
        authenticated: false,
        user: null,
        activeProfileId: null,
        profiles: [],
        items: [],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    aetherApi.clearCache();
    await aetherApi.health();
    await aetherApi.getMovieDetail(693134, 'US', 'en-US');
    await aetherApi.getTvDetail(100088, 'GB', 'en-GB');
    await aetherApi.getMovies({
      category: 'discover',
      genre: '18,9648',
      region: 'US',
      language: 'en-US',
    });
    await aetherApi.getMe();
    await aetherApi.login({ email: 'a@b.com', password: 'password123' });
    await aetherApi.updatePreferences({ region: 'JP', language: 'ja-JP' });
    await aetherApi.removeFromWatchlist('movie:693134');

    assert.equal(calls[0].url, '/api/v1/health');
    assert.equal(calls[0].credentials, 'include');

    assert.equal(calls[1].url, '/api/v1/movies/693134?region=US&language=en-US');
    assert.equal(calls[2].url, '/api/v1/tv/100088?region=GB&language=en-GB');
    assert.equal(
      calls[3].url,
      '/api/v1/movies/discover?page=1&genre=18%2C9648&region=US&language=en-US',
    );
    assert.equal(calls[4].url, '/api/v1/auth/me');
    assert.equal(calls[5].url, '/api/v1/auth/login');
    assert.equal(calls[5].method, 'POST');
    assert.equal(calls[6].url, '/api/v1/preferences');
    assert.equal(calls[6].method, 'PATCH');
    assert.equal(calls[7].url, '/api/v1/watchlist/movie%3A693134');
    assert.equal(calls[7].method, 'DELETE');
    assert.ok(calls.every((c) => c.credentials === 'include'));
  } finally {
    globalThis.fetch = originalFetch;
    aetherApi.clearCache();
  }
});

test('parseUrlHash and buildUrlHash round-trip activePage and detailTarget safely', () => {
  assert.deepEqual(parseUrlHash(''), { activePage: 'discover', detailTarget: null });
  assert.deepEqual(parseUrlHash('#/movies'), { activePage: 'movies', detailTarget: null });
  assert.deepEqual(parseUrlHash('#/collections?detail=tv:100088'), {
    activePage: 'collections',
    detailTarget: { mediaType: 'tv', id: 100088 },
  });
  assert.deepEqual(parseUrlHash('#/unknown?detail=invalid:abc'), {
    activePage: 'discover',
    detailTarget: null,
  });

  assert.equal(buildUrlHash('anime', null), '#/anime');
  assert.equal(
    buildUrlHash('search', { mediaType: 'movie', id: 693134 }),
    '#/search?detail=movie:693134',
  );
});

test('getWatchlist and getRecentlyViewed normalize StreamVerse mediaKey/mediaId to key/id', async () => {
  const originalFetch = globalThis.fetch;
  const sampleSnapshot = {
    key: 'movie:550',
    id: 550,
    mediaType: 'movie' as const,
    title: 'Fight Club',
    originalTitle: 'Fight Club',
    overview: 'An insomniac office worker...',
    posterPath: '/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg',
    backdropPath: null,
    date: '1999-10-15',
    year: '1999',
    genreIds: [18],
    voteAverage: 8.4,
    voteCount: 28000,
    originalLanguage: 'en',
    popularity: 60,
    isAnime: false,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/api/v1/watchlist')) {
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 'db-uuid-1',
              profileId: 'prof-1',
              mediaKey: 'movie:550',
              mediaId: 550,
              mediaType: 'movie',
              snapshot: sampleSnapshot,
              addedAt: '2026-12-22T00:00:00.000Z',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({
        items: [
          {
            id: 'db-uuid-2',
            profileId: 'prof-1',
            mediaKey: 'movie:550',
            mediaId: 550,
            mediaType: 'movie',
            snapshot: sampleSnapshot,
            progressPercent: 42,
            viewedAt: '2026-12-22T01:00:00.000Z',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    const wl = await aetherApi.getWatchlist();
    assert.equal(wl.length, 1);
    assert.equal(wl[0].key, 'movie:550');
    assert.equal(wl[0].id, 550);
    assert.equal(wl[0].mediaType, 'movie');

    const rv = await aetherApi.getRecentlyViewed();
    assert.equal(rv.length, 1);
    assert.equal(rv[0].key, 'movie:550');
    assert.equal(rv[0].id, 550);
    assert.equal(rv[0].progressPercent, 42);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('clearWatchlist calls DELETE /api/v1/watchlist with credentials: include', async () => {
  const calls: Array<{ url: string; method: string; credentials?: RequestCredentials }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      credentials: init?.credentials,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const res = await aetherApi.clearWatchlist();
    assert.equal(res.ok, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/v1/watchlist');
    assert.equal(calls[0].method, 'DELETE');
    assert.equal(calls[0].credentials, 'include');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('getConfig normalizes configured ?? tmdbConfigured', async () => {
  const originalFetch = globalThis.fetch;
  const imageConfig = {
    baseUrl: 'http://image.tmdb.org/t/p/',
    secureBaseUrl: 'https://image.tmdb.org/t/p/',
    posterSizes: ['w500'],
    backdropSizes: ['w1280'],
    profileSizes: ['w185'],
  };

  let mode: 'tmdbConfiguredOnly' | 'configuredFalse' = 'tmdbConfiguredOnly';
  globalThis.fetch = (async () => {
    if (mode === 'tmdbConfiguredOnly') {
      return new Response(JSON.stringify({ tmdbConfigured: true, imageConfig }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({ configured: false, tmdbConfigured: true, imageConfig }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }) as typeof fetch;

  try {
    aetherApi.clearCache();
    const first = await aetherApi.getConfig();
    assert.equal(first.configured, true);
    assert.deepEqual(first.imageConfig, imageConfig);

    aetherApi.clearCache();
    mode = 'configuredFalse';
    const second = await aetherApi.getConfig();
    assert.equal(second.configured, false);
  } finally {
    globalThis.fetch = originalFetch;
    aetherApi.clearCache();
  }
});

test('GET requests with AbortSignal use TtlRequestCache and respect signal.aborted', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = (async () => {
    fetchCount += 1;
    return new Response(
      JSON.stringify({
        query: 'dune',
        scope: 'all',
        page: 1,
        totalPages: 1,
        totalResults: 0,
        movies: [],
        tv: [],
        people: [],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    aetherApi.clearCache();
    const c1 = new AbortController();
    await aetherApi.search({ query: 'dune', scope: 'all', language: 'en-US' }, c1.signal);
    assert.equal(fetchCount, 1);

    const c2 = new AbortController();
    await aetherApi.search({ query: 'dune', scope: 'all', language: 'en-US' }, c2.signal);
    assert.equal(fetchCount, 1);

    const aborted = new AbortController();
    aborted.abort();
    await assert.rejects(
      () => aetherApi.search({ query: 'dune', scope: 'all', language: 'en-US' }, aborted.signal),
      (err: unknown) => err instanceof DOMException && err.name === 'AbortError',
    );
  } finally {
    globalThis.fetch = originalFetch;
    aetherApi.clearCache();
  }
});

test('getPersonDetail calls GET /api/v1/person/:id with credentials: include and returns PersonDetail', async () => {
  const calls: Array<{ url: string; method: string; credentials?: RequestCredentials }> = [];
  const originalFetch = globalThis.fetch;
  const mockPerson = {
    id: 287,
    name: 'Brad Pitt',
    biography: 'An American actor and film producer.',
    birthday: '1963-12-18',
    deathday: null,
    placeOfBirth: 'Shawnee, Oklahoma, USA',
    knownForDepartment: 'Acting',
    profilePath: '/cckcYc2v0yh1tc9QjRelptcOBko.jpg',
    profileUrl: 'https://image.tmdb.org/t/p/w185/cckcYc2v0yh1tc9QjRelptcOBko.jpg',
    popularity: 45.2,
    credits: [],
  };

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      credentials: init?.credentials,
    });
    return new Response(JSON.stringify(mockPerson), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    aetherApi.clearCache();
    const personWithLang = await aetherApi.getPersonDetail(287, 'en-US');
    assert.deepEqual(personWithLang, mockPerson);
    assert.equal(calls[0].url, '/api/v1/person/287?language=en-US');
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].credentials, 'include');

    const personNoLang = await aetherApi.getPersonDetail(287);
    assert.deepEqual(personNoLang, mockPerson);
    assert.equal(calls[1].url, '/api/v1/person/287');
    assert.equal(calls[1].credentials, 'include');
  } finally {
    globalThis.fetch = originalFetch;
    aetherApi.clearCache();
  }
});
