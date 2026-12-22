import type { PageId } from '../types/tmdb';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

const FOOTER_LINKS: Array<{ id: PageId; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'collections', label: 'Collections' },
  { id: 'search', label: 'Search' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'profile', label: 'Profile' },
];

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-[#F2F0EA]/10 bg-[#090A0D]">
      <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          <div className="max-w-sm">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="flex items-baseline gap-1.5 text-left"
            >
              <span className="font-editorial text-[28px] font-semibold tracking-[0.02em] text-[#F2F0EA]">
                AetherStream
              </span>
              <span className="inline-block h-1 w-1 rounded-full bg-[#C5A36A]" aria-hidden="true" />
            </button>
            <p className="mt-2 text-[13px] tracking-[0.04em] text-[#A1A2A6]">
              Discover Cinema. Find Your Stream.
            </p>
            <p className="mt-5 text-[12px] leading-[1.6] text-[#A1A2A6]/75">
              Worldwide legal streaming discovery index for cinema, television series, and
              animation.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-12 gap-y-3 sm:grid-cols-4"
          >
            {FOOTER_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className="text-left text-[13px] text-[#A1A2A6] transition-colors hover:text-[#C5A36A]"
              >
                {link.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Required TMDB & JustWatch Attribution */}
        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-[#F2F0EA]/[0.07] pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span
              className="inline-flex items-center rounded-[2px] border border-[#01B4E4]/40 bg-[#0D253F] px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-[#90CEA1]"
              aria-label="TMDB"
            >
              TMDB
            </span>
            <p className="text-[11px] leading-[1.5] text-[#A1A2A6]/80">
              This product uses the TMDB API but is not endorsed or certified by TMDB. Regional
              watch provider data is provided by JustWatch via TMDB.
            </p>
          </div>
          <p className="font-mono-meta shrink-0 text-[11px] text-[#A1A2A6]/70">
            © {new Date().getFullYear()} AetherStream
          </p>
        </div>
      </div>
    </footer>
  );
}
