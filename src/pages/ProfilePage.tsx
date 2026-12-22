import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Globe2,
  Languages,
  LogOut,
  Plus,
  Server,
  UserCheck,
  Users,
} from 'lucide-react';
import { PosterGrid } from '../components/PosterGrid';
import { DISPLAY_LANGUAGES, WORLDWIDE_REGIONS } from '../services/tmdb/config';
import type {
  AuthUser,
  CatalogCardItem,
  HealthResponse,
  PageId,
  RecentlyViewedEntry,
  TmdbImageConfig,
  UserProfile,
} from '../types/tmdb';

interface ProfilePageProps {
  health: HealthResponse | null;
  regionCode: string;
  languageCode: string;
  onChangeRegion: (code: string) => void;
  onChangeLanguage: (code: string) => void;
  watchlistCount: number;
  watchlistKeys: Set<string>;
  recentSearchesCount: number;
  recentlyViewed: RecentlyViewedEntry[];
  imageConfig?: TmdbImageConfig | null;
  onExploreDetails: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  onNavigate: (page: PageId) => void;
  user: AuthUser | null;
  profiles: UserProfile[];
  activeProfileId: string | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onSignOut: () => Promise<void>;
  onSwitchProfile: (profileId: string) => Promise<void>;
  onCreateProfile: (input: { name: string; isKids: boolean }) => Promise<void>;
}

export function ProfilePage({
  health,
  regionCode,
  languageCode,
  onChangeRegion,
  onChangeLanguage,
  watchlistCount,
  watchlistKeys,
  recentSearchesCount,
  recentlyViewed,
  imageConfig,
  onExploreDetails,
  onToggleWatchlist,
  onNavigate,
  user,
  profiles,
  activeProfileId,
  onOpenAuth,
  onSignOut,
  onSwitchProfile,
  onCreateProfile,
}: ProfilePageProps) {
  const configured = Boolean(health?.tmdbConfigured);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileKids, setNewProfileKids] = useState(false);
  const [profileActionBusy, setProfileActionBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) {
      setProfileError('Enter a profile name.');
      return;
    }
    setProfileActionBusy(true);
    setProfileError(null);
    try {
      await onCreateProfile({ name: trimmed, isKids: newProfileKids });
      setNewProfileName('');
      setNewProfileKids(false);
      setCreatingProfile(false);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Unable to create profile.');
    } finally {
      setProfileActionBusy(false);
    }
  };

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-12 border-b border-[#F2F0EA]/10 pb-8">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
          {user ? 'Member & Worldwide Preferences' : 'Guest Session & Preferences'}
        </p>
        <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
          Profile
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-[1.65] text-[#A1A2A6]">
          {user
            ? 'Manage your StreamVerse profiles, synced watchlist, viewing history, and regional TMDB discovery settings.'
            : 'Browse freely in guest mode, or sign in to sync profiles, watchlist, viewing history, and preferences.'}
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-8">
          {/* Account & Multi-Profile Panel */}
          <section className="border border-[#F2F0EA]/10 bg-[#111318] p-6 sm:p-8">
            {!user ? (
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <Users className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A36A]" strokeWidth={1.5} />
                  <div>
                    <h2 className="text-[15px] font-medium text-[#F2F0EA]">
                      Guest Mode Active
                    </h2>
                    <p className="mt-1 text-[13px] leading-[1.55] text-[#A1A2A6]">
                      Your watchlist and preferences are stored locally in this browser. Sign in or
                      create an account to sync across sessions and profiles.
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="h-10 rounded-[2px] bg-[#C5A36A] px-5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#090A0D] transition-colors hover:bg-[#D4B680]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="h-10 rounded-[2px] border border-[#F2F0EA]/20 px-5 text-[11px] uppercase tracking-[0.14em] text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A]"
                  >
                    Create Account
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[#F2F0EA]/10 pb-6 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <UserCheck
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A36A]"
                      strokeWidth={1.5}
                    />
                    <div>
                      <h2 className="text-[15px] font-medium text-[#F2F0EA]">{user.name}</h2>
                      <p className="mt-0.5 font-mono-meta text-[12px] text-[#A1A2A6]">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex h-9 items-center gap-2 self-start rounded-[2px] border border-[#F2F0EA]/18 px-4 text-[11px] uppercase tracking-[0.12em] text-[#A1A2A6] transition-colors hover:border-[#C5A36A] hover:text-[#F2F0EA] sm:self-auto"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#C5A36A]">
                      Viewing Profiles
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingProfile((prev) => !prev);
                        setProfileError(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.12em] text-[#F2F0EA] transition-colors hover:text-[#C5A36A]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{creatingProfile ? 'Cancel' : 'New Profile'}</span>
                    </button>
                  </div>

                  {creatingProfile && (
                    <form
                      onSubmit={handleCreateSubmit}
                      className="mb-5 space-y-3 border border-[#F2F0EA]/12 bg-[#090A0D] p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <input
                          type="text"
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          placeholder="Profile name"
                          aria-label="New profile name"
                          className="h-10 flex-1 rounded-[2px] border border-[#F2F0EA]/18 bg-[#111318] px-3 text-[13px] text-[#F2F0EA] placeholder-[#A1A2A6]/50 focus:border-[#C5A36A] focus:outline-none"
                        />
                        <label className="flex items-center gap-2 text-[12px] text-[#A1A2A6]">
                          <input
                            type="checkbox"
                            checked={newProfileKids}
                            onChange={(e) => setNewProfileKids(e.target.checked)}
                            className="accent-[#C5A36A]"
                          />
                          <span>Kids Profile</span>
                        </label>
                        <button
                          type="submit"
                          disabled={profileActionBusy}
                          className="h-10 rounded-[2px] bg-[#C5A36A] px-5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#090A0D] transition-colors hover:bg-[#D4B680] disabled:opacity-50"
                        >
                          {profileActionBusy ? 'Saving…' : 'Create'}
                        </button>
                      </div>
                      {profileError && (
                        <p className="text-[12px] text-[#C5A36A]">{profileError}</p>
                      )}
                    </form>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    {profiles.map((profile) => {
                      const isActive = profile.id === activeProfileId;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          disabled={isActive || profileActionBusy}
                          onClick={() => void onSwitchProfile(profile.id)}
                          className={`flex items-center justify-between rounded-[2px] border px-4 py-3.5 text-left transition-colors ${
                            isActive
                              ? 'border-[#C5A36A] bg-[#191B21]'
                              : 'border-[#F2F0EA]/12 bg-[#090A0D] hover:border-[#F2F0EA]/30'
                          }`}
                        >
                          <div>
                            <p className="text-[14px] font-medium text-[#F2F0EA]">
                              {profile.name}
                            </p>
                            <p className="mt-0.5 font-mono-meta text-[11px] text-[#A1A2A6]">
                              {profile.region} · {profile.language}
                              {profile.isKids ? ' · Kids' : ''}
                            </p>
                          </div>
                          {isActive ? (
                            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#C5A36A]">
                              <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                              Active
                            </span>
                          ) : (
                            <span className="text-[10px] uppercase tracking-[0.16em] text-[#A1A2A6]">
                              Switch
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Preferences & Server Status */}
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
                    ? 'All requests are proxied securely through the StreamVerse backend with caching and rate-limit handling.'
                    : 'Add TMDB_API_READ_ACCESS_TOKEN as a server-side secret to activate live metadata.'}
                </p>
              </div>
            </div>
          </section>
        </div>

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

            <div className="flex w-full items-center justify-between px-6 py-5 text-left">
              <span className="flex items-center gap-3 text-[14px] text-[#A1A2A6]">
                <Clock className="h-4 w-4 text-[#C5A36A]" strokeWidth={1.6} />
                Recently Viewed Titles
              </span>
              <span className="font-mono-meta text-[18px] text-[#F2F0EA]">
                {String(recentlyViewed.length).padStart(2, '0')}
              </span>
            </div>
          </div>
        </section>
      </div>

      {recentlyViewed.length > 0 && (
        <section className="mt-14 border-t border-[#F2F0EA]/10 pt-10">
          <div className="mb-6 flex items-baseline justify-between">
            <div>
              <p className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
                Viewing History
              </p>
              <h2 className="font-editorial text-[32px] font-medium text-[#F2F0EA]">
                Recently Viewed
              </h2>
            </div>
            <span className="font-mono-meta text-[12px] text-[#A1A2A6]">
              {String(recentlyViewed.length).padStart(2, '0')} Titles
            </span>
          </div>
          <PosterGrid
            items={recentlyViewed.slice(0, 10).map((entry) => entry.snapshot)}
            watchlistKeys={watchlistKeys}
            imageConfig={imageConfig}
            onSelect={onExploreDetails}
            onToggleWatchlist={onToggleWatchlist}
          />
        </section>
      )}
    </div>
  );
}
