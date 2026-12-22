import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import { Navigation } from './components/Navigation';
import { PersonDetailModal } from './components/PersonDetailModal';
import { TitleDetailModal, type DetailTab } from './components/TitleDetailModal';
import { aetherApi, ApiClientError } from './services/api';
import { DEFAULT_IMAGE_CONFIG } from './services/tmdb/config';
import { buildUrlHash, parseUrlHash } from './services/urlState';
import type {
  ApiErrorPayload,
  AuthSessionResponse,
  AuthUser,
  CatalogCardItem,
  DetailTarget,
  GenreRecord,
  HealthResponse,
  HomeFeedPayload,
  PageId,
  RecentlyViewedEntry,
  TmdbImageConfig,
  UserProfile,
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
  recentlyViewed: 'aetherstream_tmdb_recently_viewed',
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
  const initialUrlState = useMemo(() => parseUrlHash(window.location.hash), []);
  const [activePage, setActivePage] = useState<PageId>(initialUrlState.activePage);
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

  // Auth & multi-profile state (null user = Guest mode)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  // Preferences, watchlist, recently viewed, and recent searches (with localStorage guest fallback)
  const [regionCode, setRegionCode] = useState<string>(() => readString(STORAGE_KEYS.region, 'US'));
  const [languageCode, setLanguageCode] = useState<string>(() =>
    readString(STORAGE_KEYS.language, 'en-US'),
  );
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>(() =>
    readJsonArray<WatchlistEntry>(STORAGE_KEYS.watchlist),
  );
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedEntry[]>(() =>
    readJsonArray<RecentlyViewedEntry>(STORAGE_KEYS.recentlyViewed),
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJsonArray<string>(STORAGE_KEYS.recentSearches),
  );

  // Global detail modal target
  const [detailTarget, setDetailTarget] = useState<DetailTarget | null>(
    initialUrlState.detailTarget,
  );
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  const watchlistKeys = useMemo(() => new Set(watchlist.map((entry) => entry.key)), [watchlist]);

  // URL hash sync for deep links and browser back/forward
  useEffect(() => {
    const nextHash = buildUrlHash(activePage, detailTarget);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, [activePage, detailTarget]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseUrlHash(window.location.hash);
      setActivePage(parsed.activePage);
      setDetailTarget(parsed.detailTarget);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist guest fallback state to localStorage when unauthenticated
  useEffect(() => {
    if (authUser) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
    } catch {
      // ignore storage errors
    }
  }, [watchlist, authUser]);

  useEffect(() => {
    if (authUser) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.recentlyViewed, JSON.stringify(recentlyViewed));
    } catch {
      // ignore storage errors
    }
  }, [recentlyViewed, authUser]);

  useEffect(() => {
    if (authUser) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.recentSearches, JSON.stringify(recentSearches));
    } catch {
      // ignore storage errors
    }
  }, [recentSearches, authUser]);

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

  const syncRegisteredProfileData = useCallback(async (session: AuthSessionResponse) => {
    if (!session.authenticated || !session.user) {
      setAuthUser(null);
      setProfiles([]);
      setActiveProfileId(null);
      return;
    }

    setAuthUser(session.user);
    setProfiles(session.profiles);
    setActiveProfileId(session.activeProfileId);

    const currentProfile =
      session.profiles.find((p) => p.id === session.activeProfileId) ?? session.profiles[0];
    if (currentProfile) {
      if (currentProfile.region) setRegionCode(currentProfile.region);
      if (currentProfile.language) setLanguageCode(currentProfile.language);
    }

    const [wlRes, rvRes, rsRes] = await Promise.allSettled([
      aetherApi.getWatchlist(),
      aetherApi.getRecentlyViewed(),
      aetherApi.getRecentSearches(),
    ]);
    if (wlRes.status === 'fulfilled') setWatchlist(wlRes.value);
    if (rvRes.status === 'fulfilled') setRecentlyViewed(rvRes.value);
    if (rsRes.status === 'fulfilled') setRecentSearches(rsRes.value);
  }, []);

  // Check session on initial mount
  useEffect(() => {
    let cancelled = false;
    aetherApi
      .getMe()
      .then((session) => {
        if (!cancelled && session.authenticated) {
          void syncRegisteredProfileData(session);
        }
      })
      .catch(() => {
        // Stay in guest mode silently if auth endpoint is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [syncRegisteredProfileData]);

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
          message: 'Unable to reach the StreamVerse backend service.',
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

  const recordViewedItem = useCallback(
    (item: CatalogCardItem) => {
      const entry: RecentlyViewedEntry = {
        key: item.key,
        id: item.id,
        mediaType: item.mediaType,
        viewedAt: new Date().toISOString(),
        progressPercent: 0,
        snapshot: item,
      };
      setRecentlyViewed((prev) => [
        entry,
        ...prev.filter((existing) => existing.key !== item.key),
      ].slice(0, 24));

      if (authUser) {
        void aetherApi.recordRecentlyViewed(item, 0).catch(() => {
          // Non-blocking history sync
        });
      }
    },
    [authUser],
  );

  const handleExploreDetails = useCallback(
    (item: CatalogCardItem) => {
      setDetailTab('overview');
      setDetailTarget({ mediaType: item.mediaType, id: item.id, seed: item });
      recordViewedItem(item);
    },
    [recordViewedItem],
  );

  const handleFindWhereToWatch = useCallback(
    (item: CatalogCardItem) => {
      setDetailTab('availability');
      setDetailTarget({ mediaType: item.mediaType, id: item.id, seed: item });
      recordViewedItem(item);
    },
    [recordViewedItem],
  );

  const handleToggleWatchlist = useCallback(
    (item: CatalogCardItem) => {
      const exists = watchlist.some((entry) => entry.key === item.key);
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

      if (authUser) {
        const op = exists
          ? aetherApi.removeFromWatchlist(item.key)
          : aetherApi.addToWatchlist(item);
        void op.catch(() => {
          // Revert on failure by refreshing from server
          void aetherApi.getWatchlist().then(setWatchlist).catch(() => {});
        });
      }
    },
    [authUser, watchlist],
  );

  const handleClearWatchlist = useCallback(() => {
    setWatchlist([]);
    if (authUser) {
      void aetherApi.clearWatchlist().catch(() => {
        void aetherApi.getWatchlist().then(setWatchlist).catch(() => {});
      });
    }
  }, [authUser]);

  const handleRecordRecent = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      setRecentSearches((prev) => {
        const deduped = prev.filter((entry) => entry.toLowerCase() !== trimmed.toLowerCase());
        return [trimmed, ...deduped].slice(0, 6);
      });
      if (authUser) {
        void aetherApi.addRecentSearch(trimmed).catch(() => {});
      }
    },
    [authUser],
  );

  const handleClearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    if (authUser) {
      void aetherApi.clearRecentSearches().catch(() => {});
    }
  }, [authUser]);

  const handleChangeRegion = useCallback(
    (code: string) => {
      setRegionCode(code);
      aetherApi.clearCache();
      if (authUser) {
        void aetherApi.updatePreferences({ region: code }).catch(() => {});
      }
    },
    [authUser],
  );

  const handleChangeLanguage = useCallback(
    (code: string) => {
      setLanguageCode(code);
      aetherApi.clearCache();
      if (authUser) {
        void aetherApi.updatePreferences({ language: code }).catch(() => {});
      }
    },
    [authUser],
  );

  const handleOpenAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await aetherApi.logout();
    } catch {
      // ignore
    }
    setAuthUser(null);
    setProfiles([]);
    setActiveProfileId(null);
    setWatchlist(readJsonArray<WatchlistEntry>(STORAGE_KEYS.watchlist));
    setRecentlyViewed(readJsonArray<RecentlyViewedEntry>(STORAGE_KEYS.recentlyViewed));
    setRecentSearches(readJsonArray<string>(STORAGE_KEYS.recentSearches));
  }, []);

  const handleSwitchProfile = useCallback(
    async (profileId: string) => {
      await aetherApi.activateProfile(profileId);
      aetherApi.clearCache();
      const session = await aetherApi.getMe();
      await syncRegisteredProfileData(session);
    },
    [syncRegisteredProfileData],
  );

  const handleCreateProfile = useCallback(
    async (input: { name: string; isKids: boolean }) => {
      const created = await aetherApi.createProfile({
        name: input.name,
        isKids: input.isKids,
        region: regionCode,
        language: languageCode,
      });
      if (created.profile?.id) {
        await aetherApi.activateProfile(created.profile.id);
      }
      aetherApi.clearCache();
      const session = await aetherApi.getMe();
      await syncRegisteredProfileData(session);
    },
    [regionCode, languageCode, syncRegisteredProfileData],
  );

  const handleUpdateProfile = useCallback(
    async (
      profileId: string,
      input: { name?: string; isKids?: boolean; includeAdult?: boolean },
    ) => {
      await aetherApi.updateProfile(profileId, input);
      aetherApi.clearCache();
      const session = await aetherApi.getMe();
      await syncRegisteredProfileData(session);
    },
    [syncRegisteredProfileData],
  );

  const handleDeleteProfile = useCallback(
    async (profileId: string) => {
      await aetherApi.deleteProfile(profileId);
      aetherApi.clearCache();
      const session = await aetherApi.getMe();
      await syncRegisteredProfileData(session);
    },
    [syncRegisteredProfileData],
  );

  const handleToggleIncludeAdult = useCallback(
    async (includeAdult: boolean) => {
      if (!authUser || !activeProfileId) return;
      await aetherApi.updatePreferences({ includeAdult });
      aetherApi.clearCache();
      const session = await aetherApi.getMe();
      await syncRegisteredProfileData(session);
    },
    [authUser, activeProfileId, syncRegisteredProfileData],
  );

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
            onClearRecent={handleClearRecentSearches}
            languageCode={languageCode}
            imageConfig={imageConfig}
            watchlistKeys={watchlistKeys}
            onExploreDetails={handleExploreDetails}
            onSelectPerson={setSelectedPersonId}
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
            onClearWatchlist={handleClearWatchlist}
            onNavigate={handleNavigate}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            health={health}
            regionCode={regionCode}
            languageCode={languageCode}
            onChangeRegion={handleChangeRegion}
            onChangeLanguage={handleChangeLanguage}
            watchlistCount={watchlist.length}
            watchlistKeys={watchlistKeys}
            recentSearchesCount={recentSearches.length}
            recentlyViewed={recentlyViewed}
            imageConfig={imageConfig}
            onExploreDetails={handleExploreDetails}
            onToggleWatchlist={handleToggleWatchlist}
            onNavigate={handleNavigate}
            user={authUser}
            profiles={profiles}
            activeProfileId={activeProfileId}
            onOpenAuth={handleOpenAuth}
            onSignOut={handleSignOut}
            onSwitchProfile={handleSwitchProfile}
            onCreateProfile={handleCreateProfile}
            onUpdateProfile={handleUpdateProfile}
            onDeleteProfile={handleDeleteProfile}
            onToggleIncludeAdult={handleToggleIncludeAdult}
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
          user={authUser}
          activeProfile={activeProfile}
          onOpenAuth={handleOpenAuth}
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
          onChangeRegion={handleChangeRegion}
          onToggleWatchlist={handleToggleWatchlist}
          onSelectRelated={handleExploreDetails}
          onClose={() => setDetailTarget(null)}
        />

        <PersonDetailModal
          personId={selectedPersonId}
          languageCode={languageCode}
          imageConfig={imageConfig}
          watchlistKeys={watchlistKeys}
          onToggleWatchlist={handleToggleWatchlist}
          onSelectCredit={(item) => {
            setSelectedPersonId(null);
            handleExploreDetails(item);
          }}
          onClose={() => setSelectedPersonId(null)}
        />

        <AuthModal
          open={authModalOpen}
          initialMode={authModalMode}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(session) => {
            void syncRegisteredProfileData(session);
          }}
        />
      </div>
    </MotionConfig>
  );
}
