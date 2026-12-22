import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, PlayCircle, Star } from 'lucide-react';
import type { CatalogCardItem, TmdbImageConfig } from '../types/tmdb';
import { MediaArtwork } from './MediaArtwork';

interface HeroProps {
  items: CatalogCardItem[];
  activeIndex: number;
  imageConfig?: TmdbImageConfig | null;
  loading?: boolean;
  onSelectIndex: (index: number) => void;
  onExploreDetails: (item: CatalogCardItem) => void;
  onFindWhereToWatch: (item: CatalogCardItem) => void;
}

export function Hero({
  items,
  activeIndex,
  imageConfig,
  loading = false,
  onSelectIndex,
  onExploreDetails,
  onFindWhereToWatch,
}: HeroProps) {
  if (loading) {
    return (
      <section
        className="relative flex min-h-[74vh] max-h-[840px] w-full items-end bg-[#090A0D]"
        aria-label="Loading featured spotlight"
      >
        <div className="skeleton-matte absolute inset-0 opacity-60" />
        <div className="hero-scrim-left absolute inset-0" />
        <div className="hero-scrim-bottom absolute inset-0" />
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pb-20">
          <div className="skeleton-matte mb-4 h-3 w-28" />
          <div className="skeleton-matte h-14 w-3/4 max-w-lg sm:h-16" />
          <div className="skeleton-matte mt-5 h-4 w-56" />
          <div className="skeleton-matte mt-5 h-16 w-full max-w-xl" />
          <div className="mt-8 flex gap-3.5">
            <div className="skeleton-matte h-11 w-40" />
            <div className="skeleton-matte h-11 w-48" />
          </div>
        </div>
      </section>
    );
  }

  const current = items[activeIndex] ?? items[0];
  if (!current) return null;

  const categoryLabel = current.isAnime
    ? current.mediaType === 'tv'
      ? 'Trending Anime Series'
      : 'Trending Anime Film'
    : current.mediaType === 'tv'
      ? 'Trending Series'
      : 'Trending This Week';

  return (
    <section
      className="relative flex min-h-[74vh] max-h-[840px] w-full items-end overflow-hidden bg-[#090A0D]"
      aria-label="Featured spotlight"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={current.key}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0.25 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          <MediaArtwork
            path={current.backdropPath ?? current.posterPath}
            alt={current.title}
            variant="backdrop"
            imageConfig={imageConfig}
            priority
            className="object-[70%_center] md:object-center"
          />
        </motion.div>
      </AnimatePresence>

      {/* Targeted dark scrims strictly for copy readability */}
      <div className="hero-scrim-left absolute inset-0" aria-hidden="true" />
      <div className="hero-scrim-bottom absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-end gap-8 px-5 pb-14 pt-28 sm:px-8 sm:pb-16 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pb-20">
        <motion.div
          key={`copy-${current.key}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl"
        >
          <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
            {categoryLabel}
          </p>

          <h1 className="font-editorial text-[44px] font-medium leading-[0.98] tracking-[-0.01em] text-[#F2F0EA] sm:text-[60px] lg:text-[72px]">
            {current.title}
          </h1>

          <div className="font-mono-meta mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] tracking-[0.04em] text-[#A1A2A6]">
            <span className="text-[#F2F0EA]">{current.year}</span>
            <span className="text-[#F2F0EA]/25">/</span>
            <span className="uppercase">{current.mediaType === 'tv' ? 'Series' : 'Film'}</span>
            {current.originalLanguage && (
              <>
                <span className="text-[#F2F0EA]/25">/</span>
                <span className="uppercase">{current.originalLanguage}</span>
              </>
            )}
            {current.voteAverage > 0 && (
              <>
                <span className="text-[#F2F0EA]/25">/</span>
                <span className="inline-flex items-center gap-1 text-[#C5A36A]">
                  <Star className="h-3 w-3 fill-[#C5A36A] text-[#C5A36A]" strokeWidth={1.5} />
                  {current.voteAverage.toFixed(1)}
                </span>
              </>
            )}
          </div>

          {current.overview && (
            <p className="mt-5 line-clamp-3 max-w-[52ch] text-[15px] leading-[1.65] text-[#D8D6D0] sm:text-[16px]">
              {current.overview}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => onExploreDetails(current)}
              className="inline-flex h-11 items-center gap-2.5 rounded-[2px] bg-[#C5A36A] px-6 text-[13px] font-medium tracking-[0.04em] text-[#090A0D] transition-colors hover:bg-[#D4B680]"
            >
              <span>Explore Details</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={() => onFindWhereToWatch(current)}
              className="inline-flex h-11 items-center gap-2.5 rounded-[2px] border border-[#F2F0EA]/30 bg-[#090A0D]/35 px-6 text-[13px] font-normal tracking-[0.04em] text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A]"
            >
              <PlayCircle className="h-4 w-4" strokeWidth={1.6} />
              <span>Find Where to Watch</span>
            </button>
          </div>
        </motion.div>

        {items.length > 1 && (
          <div className="flex items-center gap-5 self-start lg:self-end" role="tablist" aria-label="Featured titles">
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Feature ${item.title}`}
                  onClick={() => onSelectIndex(idx)}
                  className="group flex flex-col items-start gap-2 text-left"
                >
                  <span
                    className={`font-mono-meta text-[11px] tracking-[0.1em] transition-colors ${
                      active ? 'text-[#C5A36A]' : 'text-[#A1A2A6]/70 group-hover:text-[#F2F0EA]'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span
                    className={`block h-[1px] transition-all duration-300 ${
                      active ? 'w-11 bg-[#C5A36A]' : 'w-5 bg-[#F2F0EA]/25 group-hover:bg-[#F2F0EA]/55'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
