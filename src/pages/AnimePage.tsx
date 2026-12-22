import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiStatusBanner } from '../components/ApiStatusBanner';
import { EmptyState } from '../components/EmptyState';
import { GenreSelector } from '../components/GenreSelector';
import { LoadingState } from '../components/LoadingState';
import { PosterGrid } from '../components/PosterGrid';
import { aetherApi, ApiClientError } from '../services/api';
import { ANIME_CLASSIFICATION_CONFIG } from '../services/tmdb/config';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  GenreRecord,
  TmdbImageConfig,
} from '../types/tmdb';

interface AnimePageProps {
  movieGenres: GenreRecord[];
  tvGenres: GenreRecord[];
  regionCode: string;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onExploreDetails: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
}

export function AnimePage({
  movieGenres,
  tvGenres,
  regionCode,
  languageCode,
  imageConfig,
  watchlistKeys,
  onExploreDetails,
  onToggleWatchlist,
}: AnimePageProps) {
  const [kind, setKind] = useState<'tv' | 'movie'>('tv');
  const [mode, setMode] = useState<'popular' | 'recent'>('popular');
  const [selectedGenreId, setSelectedGenreId] = useState<number | 'all'>('all');
  const [items, setItems] = useState<CatalogCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);

  const genreOptions = useMemo(() => {
    const source = kind === 'movie' ? movieGenres : tvGenres;
    const filtered = source.filter(
      (g) => g.id !== ANIME_CLASSIFICATION_CONFIG.animationGenreId,
    );
    return [{ id: 'all' as const, label: 'All' }, ...filtered.map((g) => ({ id: g.id, label: g.name }))];
  }, [kind, movieGenres, tvGenres]);

  const fetchPage = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await aetherApi.getAnime({
          kind,
          mode,
          page: targetPage,
          genre: selectedGenreId === 'all' ? undefined : selectedGenreId,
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
            message: 'Unable to load anime discovery results.',
          });
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [kind, mode, selectedGenreId, regionCode, languageCode],
  );

  useEffect(() => {
    void fetchPage(1, false);
  }, [fetchPage]);

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-8 flex flex-col justify-between gap-6 border-b border-[#F2F0EA]/10 pb-8 md:flex-row md:items-end">
        <div className="max-w-xl">
          <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
            Japanese Animation
          </p>
          <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
            Anime
          </h1>
          <p className="mt-3 text-[15px] leading-[1.65] text-[#A1A2A6]">
            Discovered via TMDB Animation genre, original-language, and anime keyword filters —
            excluding live-action titles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex border border-[#F2F0EA]/16 bg-[#111318]">
            <button
              type="button"
              onClick={() => {
                setKind('tv');
                setSelectedGenreId('all');
              }}
              className={`h-9 px-4 text-[12px] uppercase tracking-[0.08em] transition-colors ${
                kind === 'tv' ? 'bg-[#C5A36A] font-medium text-[#090A0D]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              Series
            </button>
            <button
              type="button"
              onClick={() => {
                setKind('movie');
                setSelectedGenreId('all');
              }}
              className={`h-9 px-4 text-[12px] uppercase tracking-[0.08em] transition-colors ${
                kind === 'movie' ? 'bg-[#C5A36A] font-medium text-[#090A0D]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              Movies
            </button>
          </div>

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'popular' | 'recent')}
            aria-label="Anime discovery order"
            className="h-9 rounded-[2px] border border-[#F2F0EA]/16 bg-[#111318] px-3 text-[12px] text-[#F2F0EA] focus:border-[#C5A36A] focus:outline-none"
          >
            <option value="popular">Popular</option>
            <option value="recent">Recently Released</option>
          </select>
        </div>
      </header>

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
          title="No anime found"
          description="Try broadening the genre filter or switching between popular and recently released anime."
          actionLabel="Reset Filter"
          onAction={() => {
            setSelectedGenreId('all');
            setMode('popular');
          }}
        />
      )}
    </div>
  );
}
