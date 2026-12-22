import { Bookmark, Globe2, Languages, Server } from 'lucide-react';
import { DISPLAY_LANGUAGES, WORLDWIDE_REGIONS } from '../services/tmdb/config';
import type { HealthResponse, PageId } from '../types/tmdb';

interface ProfilePageProps {
  health: HealthResponse | null;
  regionCode: string;
  languageCode: string;
  onChangeRegion: (code: string) => void;
  onChangeLanguage: (code: string) => void;
  watchlistCount: number;
  recentSearchesCount: number;
  onNavigate: (page: PageId) => void;
}

export function ProfilePage({
  health,
  regionCode,
  languageCode,
  onChangeRegion,
  onChangeLanguage,
  watchlistCount,
  recentSearchesCount,
  onNavigate,
}: ProfilePageProps) {
  const configured = Boolean(health?.tmdbConfigured);

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-12 border-b border-[#F2F0EA]/10 pb-8">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
          Worldwide Preferences
        </p>
        <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
          Profile
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-[1.65] text-[#A1A2A6]">
          Configure your streaming region and metadata language for TMDB discovery. Country
          availability is evaluated independently from display language.
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <section className="space-y-7 border border-[#F2F0EA]/10 bg-[#111318] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#F2F0EA]/10 pb-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <Globe2 className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A36A]" strokeWidth={1.5} />
              <div>
                <h2 className="text-[15px] font-medium text-[#F2F0EA]">Streaming Region</h2>
                <p className="mt-1 text-[13px] leading-[1.55] text-[#A1A2A6]">
                  Controls regional TMDB watch-provider availability and release calendars.
                </p>
              </div>
            </div>
            <select
              value={regionCode}
              onChange={(e) => onChangeRegion(e.target.value)}
              aria-label="Preferred streaming region"
              className="h-10 shrink-0 rounded-[2px] border border-[#F2F0EA]/18 bg-[#191B21] px-3 text-[13px] text-[#F2F0EA] focus:border-[#C5A36A] focus:outline-none"
            >
              {WORLDWIDE_REGIONS.map((region) => (
                <option key={region.code} value={region.code}>
                  {region.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-between gap-4 border-b border-[#F2F0EA]/10 pb-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <Languages className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A36A]" strokeWidth={1.5} />
              <div>
                <h2 className="text-[15px] font-medium text-[#F2F0EA]">Metadata Language</h2>
                <p className="mt-1 text-[13px] leading-[1.55] text-[#A1A2A6]">
                  Selects translated titles and synopses returned by TMDB.
                </p>
              </div>
            </div>
            <select
              value={languageCode}
              onChange={(e) => onChangeLanguage(e.target.value)}
              aria-label="Preferred metadata language"
              className="h-10 shrink-0 rounded-[2px] border border-[#F2F0EA]/18 bg-[#191B21] px-3 text-[13px] text-[#F2F0EA] focus:border-[#C5A36A] focus:outline-none"
            >
              {DISPLAY_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-start gap-3.5">
            <Server className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A36A]" strokeWidth={1.5} />
            <div>
              <h2 className="text-[15px] font-medium text-[#F2F0EA]">
                TMDB Service:{' '}
                <span className={configured ? 'text-[#C5A36A]' : 'text-[#A1A2A6]'}>
                  {configured ? 'Live Connected' : 'Awaiting Server Token'}
                </span>
              </h2>
              <p className="mt-1 text-[13px] leading-[1.6] text-[#A1A2A6]">
                {configured
                  ? 'All requests are proxied securely through the AetherStream backend with caching and rate-limit handling.'
                  : 'Add TMDB_API_READ_ACCESS_TOKEN as a server-side secret to activate live metadata.'}
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <div className="divide-y divide-[#F2F0EA]/10 border border-[#F2F0EA]/10 bg-[#111318]">
            <button
              type="button"
              onClick={() => onNavigate('watchlist')}
              className="flex w-full items-center justify-between px-6 py-5 text-left transition-colors hover:bg-[#191B21]"
            >
              <span className="flex items-center gap-3 text-[14px] text-[#A1A2A6]">
                <Bookmark className="h-4 w-4 text-[#C5A36A]" strokeWidth={1.6} />
                Saved in Watchlist
              </span>
              <span className="font-mono-meta text-[18px] text-[#F2F0EA]">
                {String(watchlistCount).padStart(2, '0')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="flex w-full items-center justify-between px-6 py-5 text-left transition-colors hover:bg-[#191B21]"
            >
              <span className="text-[14px] text-[#A1A2A6]">Recent Search Queries</span>
              <span className="font-mono-meta text-[18px] text-[#F2F0EA]">
                {String(recentSearchesCount).padStart(2, '0')}
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
