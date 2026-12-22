import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_IMAGE_CONFIG } from './src/services/tmdb/config';
import { createTmdbService, TmdbServiceError } from './src/services/tmdb/client';
import type { SearchScope } from './src/types/tmdb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const tmdb = createTmdbService({
  apiReadAccessToken: process.env.TMDB_API_READ_ACCESS_TOKEN,
});

// Input validators (strict allowlists)
const REGION_RE = /^[A-Z]{2}$/;
const LANG_RE = /^[a-z]{2}(?:-[A-Z]{2})?$/;
const ISO_SHORT_LANG_RE = /^[a-z]{2}$/;
const ALLOWED_MOVIE_SORTS = new Set([
  'popularity.desc',
  'popularity.asc',
  'vote_average.desc',
  'primary_release_date.desc',
  'primary_release_date.asc',
  'title.asc',
]);
const ALLOWED_TV_SORTS = new Set([
  'popularity.desc',
  'popularity.asc',
  'vote_average.desc',
  'first_air_date.desc',
  'first_air_date.asc',
  'name.asc',
]);
const ALLOWED_SCOPES = new Set<SearchScope>(['all', 'movie', 'tv', 'person']);

function parsePositiveInt(value: unknown, fallback?: number): number | null {
  if (value === undefined || value === null || value === '') {
    return fallback ?? null;
  }
  const str = String(value);
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

function parsePage(value: unknown): number {
  const num = parsePositiveInt(value, 1);
  if (!num) return 1;
  return Math.min(num, 500);
}

function parseRegion(value: unknown): string {
  const candidate = typeof value === 'string' ? value.trim().toUpperCase() : 'US';
  return REGION_RE.test(candidate) ? candidate : 'US';
}

function parseLanguage(value: unknown): string {
  const candidate = typeof value === 'string' ? value.trim() : 'en-US';
  return LANG_RE.test(candidate) ? candidate : 'en-US';
}

// Lightweight per-IP sliding window rate limiter for /api/* routes
const rateWindows = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = rateWindows.get(ip);

  if (!entry || now > entry.resetAt) {
    if (rateWindows.size > 2000) {
      rateWindows.clear();
    }
    rateWindows.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        status: 429,
        retryAfterSeconds: retryAfter,
        message: 'Too many requests. Please wait a moment and try again.',
      },
    });
    return;
  }

  entry.count += 1;
  next();
}

function sendError(res: Response, error: unknown): void {
  if (error instanceof TmdbServiceError) {
    if (error.retryAfterSeconds) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
    }
    res.status(error.status).json({ error: error.toPayload() });
    return;
  }

  res.status(500).json({
    error: {
      code: 'UPSTREAM_ERROR',
      status: 500,
      message: 'An unexpected server error occurred while processing the request.',
    },
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Basic safe headers for API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', apiRateLimiter);

  // Health endpoint (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const configured = tmdb.isConfigured();
    res.json({
      ok: true,
      tmdbConfigured: configured,
      mode: configured ? 'live' : 'unconfigured',
      imageBaseUrl: DEFAULT_IMAGE_CONFIG.secureBaseUrl,
    });
  });

  app.get('/api/tmdb/config', async (_req, res) => {
    try {
      const imageConfig = await tmdb.getImageConfig();
      res.json({
        configured: tmdb.isConfigured(),
        imageConfig,
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/genres', async (req, res) => {
    try {
      const language = parseLanguage(req.query.language);
      const genres = await tmdb.getGenres(language);
      res.json(genres);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/home', async (req, res) => {
    try {
      const region = parseRegion(req.query.region);
      const language = parseLanguage(req.query.language);
      const feed = await tmdb.getHomeFeed(region, language);
      res.json(feed);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/movies/:category', async (req, res) => {
    try {
      const category = req.params.category;
      const page = parsePage(req.query.page);
      const region = parseRegion(req.query.region);
      const language = parseLanguage(req.query.language);

      if (category === 'discover') {
        const genreId = parsePositiveInt(req.query.genre) ?? undefined;
        const rawLang =
          typeof req.query.originalLanguage === 'string'
            ? req.query.originalLanguage.trim().toLowerCase()
            : undefined;
        const originalLanguage = rawLang && ISO_SHORT_LANG_RE.test(rawLang) ? rawLang : undefined;
        const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'popularity.desc';
        const sortBy = ALLOWED_MOVIE_SORTS.has(rawSort) ? rawSort : 'popularity.desc';
        const minVoteCount = parsePositiveInt(req.query.minVoteCount) ?? undefined;

        const data = await tmdb.discoverMovies({
          page,
          genreId,
          originalLanguage,
          sortBy,
          minVoteCount,
          region,
          language,
        });
        res.json(data);
        return;
      }

      if (
        category === 'popular' ||
        category === 'now_playing' ||
        category === 'upcoming' ||
        category === 'top_rated'
      ) {
        const data = await tmdb.getMoviesList(category, { page, region, language });
        res.json(data);
        return;
      }

      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          status: 400,
          message: 'Unknown movie category requested.',
        },
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/tv/:category', async (req, res) => {
    try {
      const category = req.params.category;
      const page = parsePage(req.query.page);
      const language = parseLanguage(req.query.language);

      if (category === 'discover') {
        const genreId = parsePositiveInt(req.query.genre) ?? undefined;
        const rawLang =
          typeof req.query.originalLanguage === 'string'
            ? req.query.originalLanguage.trim().toLowerCase()
            : undefined;
        const originalLanguage = rawLang && ISO_SHORT_LANG_RE.test(rawLang) ? rawLang : undefined;
        const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'popularity.desc';
        const sortBy = ALLOWED_TV_SORTS.has(rawSort) ? rawSort : 'popularity.desc';
        const minVoteCount = parsePositiveInt(req.query.minVoteCount) ?? undefined;

        const data = await tmdb.discoverTv({
          page,
          genreId,
          originalLanguage,
          sortBy,
          minVoteCount,
          language,
        });
        res.json(data);
        return;
      }

      if (category === 'popular' || category === 'top_rated') {
        const data = await tmdb.getTvList(category, { page, language });
        res.json(data);
        return;
      }

      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          status: 400,
          message: 'Unknown TV category requested.',
        },
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/anime', async (req, res) => {
    try {
      const kind = req.query.kind === 'movie' ? 'movie' : 'tv';
      const mode = req.query.mode === 'recent' ? 'recent' : 'popular';
      const page = parsePage(req.query.page);
      const genreId = parsePositiveInt(req.query.genre) ?? undefined;
      const region = parseRegion(req.query.region);
      const language = parseLanguage(req.query.language);

      const data = await tmdb.getAnime({ kind, mode, page, genreId, region, language });
      res.json(data);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/movie/:id', async (req, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({
          error: {
            code: 'INVALID_INPUT',
            status: 400,
            message: 'Movie ID must be a positive integer.',
          },
        });
        return;
      }
      const region = parseRegion(req.query.region);
      const language = parseLanguage(req.query.language);
      const detail = await tmdb.getMovieDetail(id, region, language);
      res.json(detail);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/tv/:id', async (req, res) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({
          error: {
            code: 'INVALID_INPUT',
            status: 400,
            message: 'TV series ID must be a positive integer.',
          },
        });
        return;
      }
      const region = parseRegion(req.query.region);
      const language = parseLanguage(req.query.language);
      const detail = await tmdb.getTvDetail(id, region, language);
      res.json(detail);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.get('/api/tmdb/search', async (req, res) => {
    try {
      const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (rawQuery.length > 120) {
        res.status(400).json({
          error: {
            code: 'INVALID_INPUT',
            status: 400,
            message: 'Search query must be 120 characters or fewer.',
          },
        });
        return;
      }
      const rawScope = typeof req.query.type === 'string' ? req.query.type : 'all';
      const scope: SearchScope = ALLOWED_SCOPES.has(rawScope as SearchScope)
        ? (rawScope as SearchScope)
        : 'all';
      const page = parsePage(req.query.page);
      const language = parseLanguage(req.query.language);

      const results = await tmdb.search({ query: rawQuery, scope, page, language });
      res.json(results);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        status: 404,
        message: 'API endpoint not found.',
      },
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `AetherStream server listening on http://localhost:${PORT} (TMDB: ${tmdb.isConfigured() ? 'configured' : 'missing token'})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
