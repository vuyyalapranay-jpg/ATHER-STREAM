import { Star } from 'lucide-react';
import type { CatalogCardItem, TmdbImageConfig } from '../types/tmdb';
import { MediaArtwork } from './MediaArtwork';
import { WatchlistButton } from './WatchlistButton';

interface MovieCardProps {
  item: CatalogCardItem;
  saved: boolean;
  imageConfig?: TmdbImageConfig | null;
  onSelect: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  className?: string;
}

export function MovieCard({
  item,
  saved,
  imageConfig,
  onSelect,
  onToggleWatchlist,
  className = '',
}: MovieCardProps) {
  return (
    <article className={`group relative flex flex-col ${className}`}>
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[2px] border border-[#F2F0EA]/[0.07] bg-[#111318] transition-colors duration-300 group-hover:border-[#C5A36A]/45">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="block h-full w-full text-left focus-visible:outline-offset-[-2px]"
          aria-label={`Explore ${item.title} (${item.year})`}
        >
          <MediaArtwork
            path={item.posterPath}
            alt={item.title}
            variant="poster"
            imageConfig={imageConfig}
            fallbackTitle={item.title}
            className="transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />

          {/* Subtle hover overlay revealing Explore prompt */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#090A0D]/90 via-[#090A0D]/20 to-transparent p-3.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C5A36A]">
              Explore
            </span>
          </div>
        </button>

        {/* Independent top-right watchlist toggle (valid non-nested button) */}
        <div
          className={`absolute right-2.5 top-2.5 z-10 transition-opacity duration-200 ${
            saved
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
          }`}
        >
          <WatchlistButton
            saved={saved}
            onToggle={() => onToggleWatchlist(item)}
            titleLabel={item.title}
          />
        </div>
      </div>

      {/* Minimal caption: Title, Year, and TMDB score when rated */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="mt-3 flex flex-col items-start text-left"
      >
        <h3 className="w-full truncate text-[14px] font-medium leading-[1.35] text-[#F2F0EA] transition-colors group-hover:text-[#C5A36A]">
          {item.title}
        </h3>
        <div className="font-mono-meta mt-0.5 flex items-center gap-2 text-[11px] text-[#A1A2A6]">
          <span>{item.year}</span>
          {item.voteAverage > 0 && (
            <>
              <span className="text-[#F2F0EA]/20">·</span>
              <span className="inline-flex items-center gap-1 text-[#C5A36A]">
                <Star className="h-2.5 w-2.5 fill-[#C5A36A] text-[#C5A36A]" strokeWidth={1.5} />
                {item.voteAverage.toFixed(1)}
              </span>
            </>
          )}
        </div>
      </button>
    </article>
  );
}
