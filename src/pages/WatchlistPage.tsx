import { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { PosterGrid } from '../components/PosterGrid';
import type {
  CatalogCardItem,
  MediaType,
  PageId,
  TmdbImageConfig,
  WatchlistEntry,
} from '../types/tmdb';

interface WatchlistPageProps {
  entries: WatchlistEntry[];
  imageConfig?: TmdbImageConfig | null;
  onExploreDetails: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  onClearWatchlist: () => void;
  onNavigate: (page: PageId) => void;
}

export function WatchlistPage({
  entries,
  imageConfig,
  onExploreDetails,
  onToggleWatchlist,
  onClearWatchlist,
  onNavigate,
}: WatchlistPageProps) {
  const [filter, setFilter] = useState<'all' | MediaType | 'anime'>('all');

  const watchlistKeys = useMemo(() => new Set(entries.map((e) => e.key)), [entries]);

  const filteredItems = useMemo(() => {
    const snapshots = entries.map((e) => e.snapshot);
    if (filter === 'all') return snapshots;
    if (filter === 'anime') return snapshots.filter((i) => i.isAnime);
    return snapshots.filter((i) => i.mediaType === filter);
  }, [entries, filter]);

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-10 flex flex-col justify-between gap-6 border-b border-[#F2F0EA]/10 pb-8 md:flex-row md:items-end">
        <div>
          <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
            Personal Queue
          </p>
          <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
            Watchlist
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-[1.65] text-[#A1A2A6]">
            Saved movie and TV series references stored locally in this browser with distinct media
            identifiers.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearWatchlist}
            className="self-start text-[12px] tracking-[0.06em] text-[#A1A2A6] underline decoration-[#F2F0EA]/20 underline-offset-4 transition-colors hover:text-[#F2F0EA] md:self-end"
          >
            Clear Watchlist
          </button>
        )}
      </header>

      {entries.length > 0 && (
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EA]/10 pb-3">
          <div className="flex items-center gap-6" role="tablist" aria-label="Filter watchlist">
            {(
              [
                { id: 'all', label: 'All Saved' },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'Series' },
                { id: 'anime', label: 'Anime' },
              ] as Array<{ id: 'all' | MediaType | 'anime'; label: string }>
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.id)}
                  className={`text-[12px] uppercase tracking-[0.08em] transition-colors ${
                    active ? 'font-medium text-[#C5A36A]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="font-mono-meta text-[12px] text-[#A1A2A6]">
            {String(filteredItems.length).padStart(2, '0')} Saved
          </span>
        </div>
      )}

      {filteredItems.length > 0 ? (
        <PosterGrid
          items={filteredItems}
          watchlistKeys={watchlistKeys}
          imageConfig={imageConfig}
          onSelect={onExploreDetails}
          onToggleWatchlist={onToggleWatchlist}
        />
      ) : (
        <EmptyState
          eyebrow={entries.length === 0 ? 'Empty Queue' : 'No Matches'}
          title={
            entries.length === 0 ? 'Your watchlist is quiet' : 'No saved titles in this filter'
          }
          description={
            entries.length === 0
              ? 'Save movies, series, or anime while browsing to keep track of what you want to watch next.'
              : 'Switch the format filter to inspect your other saved titles.'
          }
          actionLabel={entries.length === 0 ? 'Explore Discover' : 'Show All Saved'}
          onAction={() => (entries.length === 0 ? onNavigate('discover') : setFilter('all'))}
        />
      )}
    </div>
  );
}
