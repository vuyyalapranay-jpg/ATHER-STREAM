import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { ApiStatusBanner } from '../components/ApiStatusBanner';
import { LoadingState } from '../components/LoadingState';
import { PosterGrid } from '../components/PosterGrid';
import { aetherApi, ApiClientError } from '../services/api';
import { CURATED_PROGRAMS } from '../services/tmdb/config';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  CuratedProgramConfig,
  TmdbImageConfig,
} from '../types/tmdb';

interface CollectionsPageProps {
  regionCode: string;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onExploreDetails: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
}

export function CollectionsPage({
  regionCode,
  languageCode,
  imageConfig,
  watchlistKeys,
  onExploreDetails,
  onToggleWatchlist,
}: CollectionsPageProps) {
  const [activeProgram, setActiveProgram] = useState<CuratedProgramConfig | null>(null);
  const [items, setItems] = useState<CatalogCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);

  const loadProgram = useCallback(
    async (program: CuratedProgramConfig, targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        let res;
        if (program.mediaType === 'anime') {
          res = await aetherApi.getAnime({
            kind: 'movie',
            mode: program.query.animeMode ?? 'popular',
            page: targetPage,
            region: regionCode,
            language: languageCode,
          });
        } else if (program.mediaType === 'tv') {
          res = await aetherApi.getTv({
            category: 'discover',
            page: targetPage,
            genre: program.query.genreIds?.length ? program.query.genreIds.join(',') : undefined,
            originalLanguage: program.query.originalLanguage,
            sort: program.query.sortBy,
            minVoteCount: program.query.minVoteCount,
            language: languageCode,
          });
        } else {
          res = await aetherApi.getMovies({
            category: 'discover',
            page: targetPage,
            genre: program.query.genreIds?.length ? program.query.genreIds.join(',') : undefined,
            originalLanguage: program.query.originalLanguage,
            sort: program.query.sortBy,
            minVoteCount: program.query.minVoteCount,
            region: regionCode,
            language: languageCode,
          });
        }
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
            message: 'Unable to load collection from TMDB.',
          });
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [regionCode, languageCode],
  );

  useEffect(() => {
    if (!activeProgram) return;
    void loadProgram(activeProgram, 1, false);
  }, [activeProgram, loadProgram]);

  if (activeProgram) {
    return (
      <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
        <button
          type="button"
          onClick={() => {
            setActiveProgram(null);
            setItems([]);
            setError(null);
          }}
          className="mb-8 inline-flex items-center gap-2 text-[12px] tracking-[0.08em] text-[#A1A2A6] transition-colors hover:text-[#C5A36A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>All Collections</span>
        </button>

        <header className="mb-10 border-b border-[#F2F0EA]/10 pb-8">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
            {activeProgram.subtitle}
          </p>
          <h1 className="font-editorial text-[42px] font-medium leading-[1.03] text-[#F2F0EA] sm:text-[54px]">
            {activeProgram.title}
          </h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-[1.65] text-[#A1A2A6]">
            {activeProgram.description}
          </p>
        </header>

        {error ? (
          <ApiStatusBanner error={error} onRetry={() => void loadProgram(activeProgram, 1, false)} />
        ) : loading ? (
          <LoadingState count={10} />
        ) : (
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
                  onClick={() => void loadProgram(activeProgram, page + 1, true)}
                  className="h-11 rounded-[2px] border border-[#F2F0EA]/20 px-8 text-[12px] uppercase tracking-[0.12em] text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A] disabled:opacity-50"
                >
                  {loadingMore ? 'Loading…' : `Load More (Page ${page + 1})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-12 border-b border-[#F2F0EA]/10 pb-8">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
          Dynamic Discovery Programs
        </p>
        <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
          Collections
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-[1.65] text-[#A1A2A6]">
          Live thematic programs powered directly by TMDB discover queries across languages,
          genres, and formats.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {CURATED_PROGRAMS.map((program, index) => (
          <button
            key={program.id}
            type="button"
            onClick={() => setActiveProgram(program)}
            className="group flex flex-col justify-between rounded-[2px] border border-[#F2F0EA]/10 bg-[#111318] p-7 text-left transition-colors hover:border-[#C5A36A]/55 hover:bg-[#16181F]"
          >
            <div>
              <div className="flex items-start justify-between gap-4">
                <span className="font-mono-meta text-[11px] text-[#C5A36A]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <ArrowUpRight
                  className="h-4 w-4 text-[#A1A2A6] transition-colors group-hover:text-[#C5A36A]"
                  strokeWidth={1.6}
                />
              </div>
              <p className="mt-8 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
                {program.subtitle}
              </p>
              <h2 className="font-editorial mt-2 text-[32px] font-medium leading-[1.06] text-[#F2F0EA] transition-colors group-hover:text-[#C5A36A]">
                {program.title}
              </h2>
              <p className="mt-3 text-[13px] leading-[1.65] text-[#A1A2A6]">
                {program.description}
              </p>
            </div>
            <p className="mt-7 border-t border-[#F2F0EA]/[0.08] pt-4 text-[11px] uppercase tracking-[0.14em] text-[#A1A2A6]/80">
              {program.mediaType === 'anime'
                ? 'Live Anime Query'
                : program.mediaType === 'tv'
                  ? 'Live Series Query'
                  : 'Live Film Query'}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
