import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Footer } from './components/Footer';
import { Navigation } from './components/Navigation';
import { TitleDetailModal, type DetailTab } from './components/TitleDetailModal';
import { aetherApi, ApiClientError } from './services/api';
import { DEFAULT_IMAGE_CONFIG } from './services/tmdb/config';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  GenreRecord,
  HealthResponse,
  HomeFeedPayload,
  MediaType,
  PageId,
  TmdbImageConfig,
  WatchlistEntry,
} from './types/tmdb';
import { AnimePage } from './pages/AnimePage';
import { CollectionsPage } from './pages/CollectionsPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { MoviesPage } from './pages/MoviesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SearchPage } from './pages/SearchPage';
import { SeriesPage } from './pages/SeriesPage';
import { WatchlistPage } from './pages/WatchlistPage';

const STORAGE_KEYS = {
  watchlist: 'aetherstream_tmdb_watchlist',
  recentSearches: 'aetherstream_tmdb_recent_searches',
  region: 'aetherstream_tmdb_region',
  language: 'aetherstream_tmdb_language',
};

function readJsonArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readString(key: string, fallback: string): string {
  try {
    const raw = window.localStorage.getItem(key);
    return raw && raw.trim() ? raw : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('discover');
  const [heroIndex, setHeroIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  // Server health & live TMDB home state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [imageConfig, setImageConfig] = useState<TmdbImageConfig>(DEFAULT_IMAGE_CONFIG);
  const [homeFeed, setHomeFeed] = useState<HomeFeedPayload | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<ApiErrorPayload | null>(null);
  const [movieGenres, setMovieGenres] = useState<GenreRecord[]>([]);
  const [tvGenres, setTvGenres] = useState<GenreRecord[]>([]);

  // Local browser preferences & watchlist (distinct movie:id / tv:id keys)
  const [regionCode, setRegionCode] = useState<string>(() => readString(STORAGE_KEYS.region, 'US'));
  const [languageCode, setLanguageCode] = useState<string>(() =>
    readString(STORAGE_KEYS.language, 'en-US'),
  );
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>(() =>
    readJsonArray<WatchlistEntry>(STORAGE_KEYS.watchlist),
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJsonArray<string>(STORAGE_KEYS.recentSearches),
  );

  // Global detail modal target
  const [detailTarget, setDetailTarget] = useState<{
    mediaType: MediaType;
    id: number;
    seed?: CatalogCardItem;
  } | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');

  const watchlistKeys = useMemo(() => new Set(watchlist.map((entry) => entry.key)), [watchlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
    } catch {
      // ignore storage errors
    }
  }, [watchlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.recentSearches, JSON.stringify(recentSearches));
    } catch {
      // ignore storage errors
    }
  }, [recentSearches]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.region, regionCode);
    } catch {
      // ignore storage errors
    }
  }, [regionCode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.language, languageCode);
    } catch {
      // ignore storage errors
    }
  }, [languageCode]);

  const loadBootstrap = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const h = await aetherApi.health();
      setHealth(h);
      if (!h.tmdbConfigured) {
        setHomeFeed(null);
        setHomeError({
          code: 'MISSING_API_TOKEN',
          status: 503,
          message:
            'TMDB API credentials are not configured on the server yet. Add TMDB_API_READ_ACCESS_TOKEN as a server-side secret to load live movies, series, and anime.',
        });
        return;
      }

      const feed = await aetherApi.getHomeFeed(regionCode, languageCode);
      setHomeFeed(feed);
      setImageConfig(feed.imageConfig);
      setMovieGenres(feed.genres.movie);
      setTvGenres(feed.genres.tv);
      setHeroIndex(0);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setHomeError(err.payload);
      } else {
        setHomeError({
          code: 'NETWORK_ERROR',
          status: 0,
          message: 'Unable to reach the AetherStream backend service.',
        });
      }
    } finally {
      setHomeLoading(false);
    }
  }, [regionCode, languageCode]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const handleNavigate = useCallback((page: PageId) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExploreDetails = useCallback((item: CatalogCardItem) => {
    setDetailTab('overview');
    setDetailTarget({ mediaType: item.mediaType, id: item.id, seed: item });
  }, []);

  const handleFindWhereToWatch = useCallback((item: CatalogCardItem) => {
    setDetailTab('availability');
    setDetailTarget({ mediaType: item.mediaType, id: item.id, seed: item });
  }, []);

  const handleToggleWatchlist = useCallback((item: CatalogCardItem) => {
    setWatchlist((prev) => {
      if (prev.some((entry) => entry.key === item.key)) {
        return prev.filter((entry) => entry.key !== item.key);
      }
      return [
        {
          key: item.key,
          id: item.id,
          mediaType: item.mediaType,
          addedAt: new Date().toISOString(),
          snapshot: item,
        },
        ...prev,
      ];
    });
  }, []);

  const handleRecordRecent = useCallback((value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const deduped = prev.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase());
      return [trimmed, ...deduped].slice(0, 6);
    });
  }, []);

  const renderPage = () => {
    switch (activePage) {
      case 'discover':
        return (
          <DiscoverPage
            feed={homeFeed}
            loading={homeLoading}
            error={homeError}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            heroIndex={heroIndex}
            onChangeHeroIndex={setHeroIndex}
            onExploreDetails={handleExploreDetails}
            onFindWhereToWatch={handleFindWhereToWatch}
            onToggleWatchlist={handleToggleWatchlist}
            onNavigate={handleNavigate}
            onRetry={() => {
              aetherApi.clearCache();
              void loadBootstrap();
            }}
          />
        );
      case 'movies':
        return (
          <MoviesPage
            genres={movieGenres}
            regionCode={regionCode}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
          />
        );
      case 'series':
        return (
          <SeriesPage
            genres={tvGenres}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
          />
        );
      case 'anime':
        return (
          <AnimePage
            movieGenres={movieGenres}
            tvGenres={tvGenres}
            regionCode={regionCode}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
          />
        );
      case 'collections':
        return (
          <CollectionsPage
            regionCode={regionCode}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
          />
        );
      case 'search':
        return (
          <SearchPage
            query={searchQuery}
            onChangeQuery={setSearchQuery}
            onRecordRecent={handleRecordRecent}
            recentSearches={recentSearches}
            onClearRecent={() => setRecentSearches([])}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
          />
        );
      case 'watchlist':
        return (
          <WatchlistPage
            entries={watchlist}
            imageConfig={imageConfig}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
            onClearWatchlist={() => setWatchlist([])}
            onNavigate={handleNavigate}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            health={health}
            regionCode={regionCode}
            languageCode={languageCode}
            onChangeRegion={setRegionCode}
            onChangeLanguage={setLanguageCode}
            watchlistCount={watchlist.length}
            recentSearchesCount={recentSearches.length}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#090A0D] text-[#F2F0EA]">
        <Navigation
          activePage={activePage}
          onNavigate={handleNavigate}
          watchlistCount={watchlist.length}
        />

        <main>
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer onNavigate={handleNavigate} />

        <TitleDetailModal
          target={detailTarget}
          initialTab={detailTab}
          regionCode={regionCode}
          languageCode={languageCode}
          imageConfig={imageConfig}
          watchlistKeys={watchlistKeys}
          onChangeRegion={setRegionCode}
          onToggleWatchlist={handleToggleWatchlist}
          onSelectRelated={handleExploreDetails}
          onClose={() => setDetailTarget(null)}
        />
      </div>
    </MotionConfig>
  );
}
