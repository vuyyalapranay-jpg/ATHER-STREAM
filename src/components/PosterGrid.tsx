import type { CatalogCardItem, TmdbImageConfig } from '../types/tmdb';
import { MovieCard } from './MovieCard';

interface PosterGridProps {
  items: CatalogCardItem[];
  watchlistKeys: Set<string>;
  imageConfig?: TmdbImageConfig | null;
  onSelect: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
}

export function PosterGrid({
  items,
  watchlistKeys,
  imageConfig,
  onSelect,
  onToggleWatchlist,
}: PosterGridProps) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => (
        <MovieCard
          key={item.key}
          item={item}
          saved={watchlistKeys.has(item.key)}
          imageConfig={imageConfig}
          onSelect={onSelect}
          onToggleWatchlist={onToggleWatchlist}
        />
      ))}
    </div>
  );
}
