import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiStatusBanner } from '../components/ApiStatusBanner';
import { EmptyState } from '../components/EmptyState';
import { GenreSelector } from '../components/GenreSelector';
import { LoadingState } from '../components/LoadingState';
import { PosterGrid } from '../components/PosterGrid';
import { aetherApi, ApiClientError } from '../services/api';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  GenreRecord,
  TmdbImageConfig,
} from '../types/tmdb';

type MovieFeedTab = 'popular' | 'now_playing' | 'upcoming' | 'top_rated';

interface MoviesPageProps {
  genres: GenreRecord[];
  regionCode: string;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onExploreDetails: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
}

const FEED_TABS: Array<{ id: MovieFeedTab; label: string }> = [
  { id: 'popular', label: 'Popular' },
  { id: 'now_playing', label: 'Now Playing' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'top_rated', label: 'Top Rated' },
];

export function MoviesPage({
  genres,
  regionCode,
  languageCode,
  imageConfig,
  watchlistKeys,
  onExploreDetails,
  onToggleWatchlist,
}: MoviesPageProps) {
  const [feedTab, setFeedTab] = useState<MovieFeedTab>('popular');
  const [selectedGenreId, setSelectedGenreId] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState('popularity.desc');
  const [items, setItems] = useState<CatalogCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);

  const genreOptions = useMemo(
    () => [{ id: 'all' as const, label: 'All' }, ...genres.map((g) => ({ id: g.id, label: g.name }))],
    [genres],
  );

  const fetchPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const useDiscover = selectedGenreId !== 'all';
        const res = await aetherApi.getMovies({
          category: useDiscover ? 'discover' : feedTab,
          page: targetPage,
          genre: selectedGenreId === 'all' ? undefined : selectedGenreId,
          sort: useDiscover ? sortBy : undefined,
          region: regionCode,
          language: languageCode,
        });
        setPage(res.page);
        setTotalPages(res.totalPages);
        setItems((prev) => {
          if (!append) return res.results;
          const seen = new Set(prev.map((i) => i.key));
          return [...prev, ...res.results.filter((i) => !seen.has(i.key))];
        });
      } catch (err) {
        if (err instanceof ApiClientError) setError(err.payload);
        else {
          setError({
            code: 'NETWORK_ERROR',
            status: 0,
            message: 'Unable to load movies from TMDB.',
          });
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [feedTab, selectedGenreId, sortBy, regionCode, languageCode],
  );

  useEffect(() => {
    void fetchPage(1, false);
  }, [fetchPage]);

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-8 flex flex-col justify-between gap-6 border-b border-[#F2F0EA]/10 pb-8 md:flex-row md:items-end">
        <div className="max-w-xl">
          <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
            Feature Cinema
          </p>
          <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
            Movies
          </h1>
          <p className="mt-3 text-[15px] leading-[1.65] text-[#A1A2A6]">
            Live worldwide movie catalogs synchronized from The Movie Database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {selectedGenreId !== 'all' && (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort movies"
              className="h-9 rounded-[2px] border border-[#F2F0EA]/16 bg-[#111318] px-3 text-[12px] text-[#F2F0EA] focus:border-[#C5A36A] focus:outline-none"
            >
              <option value="popularity.desc">Most Popular</option>
              <option value="vote_average.desc">Highest Rated</option>
              <option value="primary_release_date.desc">Newest Releases</option>
              <option value="title.asc">Title A–Z</option>
            </select>
          )}
        </div>
      </header>

      {/* Category tabs */}
      <div className="rail-scroll mb-6 flex items-center gap-6 overflow-x-auto border-b border-[#F2F0EA]/10 pb-3">
        {FEED_TABS.map((tab) => {
          const active = selectedGenreId === 'all' && feedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedGenreId('all');
                setFeedTab(tab.id);
              }}
              className={`shrink-0 whitespace-nowrap text-[12px] uppercase tracking-[0.08em] transition-colors ${
                active ? 'font-medium text-[#C5A36A]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {genreOptions.length > 1 && (
        <div className="mb-10">
          <GenreSelector
            options={genreOptions}
            selectedId={selectedGenreId}
            onSelect={setSelectedGenreId}
          />
        </div>
      )}

      {error ? (
        <ApiStatusBanner error={error} onRetry={() => void fetchPage(1, false)} />
      ) : loading ? (
        <LoadingState count={10} />
      ) : items.length > 0 ? (
        <>
          <PosterGrid
            items={items}
            watchlistKeys={watchlistKeys}
            imageConfig={imageConfig}
            onSelect={onExploreDetails}
            onToggleWatchlist={onToggleWatchlist}
          />
          {page < totalPages && (
            <div className="mt-12 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchPage(page + 1, true)}
                className="h-11 rounded-[2px] border border-[#F2F0EA]/20 px-8 text-[12px] uppercase tracking-[0.12em] text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A] disabled:opacity-50"
              >
                {loadingMore ? 'Loading…' : `Load More (Page ${page + 1})`}
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          eyebrow="No Matches"
          title="No movies found"
          description="No TMDB movies matched this filter selection."
          actionLabel="Reset Filter"
          onAction={() => setSelectedGenreId('all')}
        />
      )}
    </div>
  );
}
