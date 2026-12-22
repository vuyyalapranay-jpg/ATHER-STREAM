import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, LogIn, Menu, Search, User, X } from 'lucide-react';
import type { AuthUser, PageId, UserProfile } from '../types/tmdb';

interface NavigationProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  watchlistCount: number;
  user: AuthUser | null;
  activeProfile: UserProfile | null;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

const CENTER_LINKS: Array<{ id: PageId; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'anime', label: 'Anime' },
  { id: 'collections', label: 'Collections' },
];

export function Navigation({
  activePage,
  onNavigate,
  watchlistCount,
  user,
  activeProfile,
  onOpenAuth,
}: NavigationProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleSelect = (page: PageId) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
          scrolled || activePage !== 'discover'
            ? 'border-b border-[#F2F0EA]/10 bg-[#090A0D]'
            : 'bg-gradient-to-b from-[#090A0D]/85 via-[#090A0D]/40 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:h-[72px] lg:px-12">
          {/* Left: Wordmark */}
          <button
            type="button"
            onClick={() => handleSelect('discover')}
            className="group flex items-baseline gap-1.5 whitespace-nowrap text-left"
            aria-label="AetherStream home"
          >
            <span className="font-editorial text-[24px] font-semibold tracking-[0.02em] text-[#F2F0EA] transition-colors group-hover:text-[#C5A36A] sm:text-[26px]">
              AetherStream
            </span>
            <span className="inline-block h-1 w-1 rounded-full bg-[#C5A36A]" aria-hidden="true" />
          </button>

          {/* Center: Primary navigation */}
          <nav className="hidden items-center gap-7 lg:flex xl:gap-9" aria-label="Primary">
            {CENTER_LINKS.map((link) => {
              const isActive = activePage === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleSelect(link.id)}
                  className={`relative whitespace-nowrap py-2 text-[13px] font-normal tracking-[0.06em] transition-colors ${
                    isActive ? 'text-[#F2F0EA]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-underline"
                      className="absolute inset-x-0 bottom-0 h-[1px] bg-[#C5A36A]"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Utility navigation */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => handleSelect('search')}
              aria-label="Search catalog"
              aria-current={activePage === 'search' ? 'page' : undefined}
              className={`flex h-9 items-center gap-2 whitespace-nowrap px-2.5 text-[13px] transition-colors ${
                activePage === 'search'
                  ? 'text-[#C5A36A]'
                  : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              <Search className="h-[17px] w-[17px]" strokeWidth={1.6} />
              <span className="hidden xl:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelect('watchlist')}
              aria-label={`Watchlist (${watchlistCount} saved)`}
              aria-current={activePage === 'watchlist' ? 'page' : undefined}
              className={`hidden h-9 items-center gap-2 whitespace-nowrap px-2.5 text-[13px] transition-colors sm:flex ${
                activePage === 'watchlist'
                  ? 'text-[#C5A36A]'
                  : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              <Bookmark className="h-[17px] w-[17px]" strokeWidth={1.6} />
              <span className="hidden xl:inline">Watchlist</span>
              {watchlistCount > 0 && (
                <span className="font-mono-meta text-[11px] text-[#C5A36A]">
                  {watchlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect('profile')}
              aria-label={activeProfile ? `Profile (${activeProfile.name})` : 'Profile'}
              aria-current={activePage === 'profile' ? 'page' : undefined}
              className={`hidden h-9 items-center gap-2 whitespace-nowrap px-2.5 text-[13px] transition-colors sm:flex ${
                activePage === 'profile'
                  ? 'text-[#C5A36A]'
                  : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
              }`}
            >
              <User className="h-[17px] w-[17px]" strokeWidth={1.6} />
              <span className="hidden xl:inline">
                {activeProfile ? activeProfile.name : 'Profile'}
              </span>
            </button>

            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                aria-label="Sign in"
                className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[#C5A36A]/45 px-3 text-[11px] uppercase tracking-[0.12em] text-[#C5A36A] transition-colors hover:border-[#C5A36A] hover:bg-[#C5A36A] hover:text-[#090A0D] sm:flex"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Sign In</span>
              </button>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="flex h-9 w-9 items-center justify-center text-[#F2F0EA] transition-colors hover:text-[#C5A36A] lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" strokeWidth={1.6} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-30 bg-[#090A0D] pt-20 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div className="flex h-full flex-col justify-between px-6 pb-10">
              <nav className="flex flex-col border-t border-[#F2F0EA]/10">
                {CENTER_LINKS.map((link) => {
                  const isActive = activePage === link.id;
                  return (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => handleSelect(link.id)}
                      className={`flex items-center justify-between border-b border-[#F2F0EA]/10 py-5 text-left font-editorial text-3xl transition-colors ${
                        isActive ? 'text-[#C5A36A]' : 'text-[#F2F0EA] hover:text-[#C5A36A]'
                      }`}
                    >
                      <span>{link.label}</span>
                      {isActive && <span className="h-1.5 w-1.5 bg-[#C5A36A]" />}
                    </button>
                  );
                })}
              </nav>

              <div className="space-y-4 border-t border-[#F2F0EA]/10 pt-6">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelect('watchlist')}
                    className={`flex items-center justify-center gap-2 border py-3 text-sm transition-colors ${
                      activePage === 'watchlist'
                        ? 'border-[#C5A36A] text-[#C5A36A]'
                        : 'border-[#F2F0EA]/15 text-[#F2F0EA]'
                    }`}
                  >
                    <Bookmark className="h-4 w-4" strokeWidth={1.6} />
                    <span>Watchlist</span>
                    {watchlistCount > 0 && (
                      <span className="font-mono-meta text-xs text-[#C5A36A]">{watchlistCount}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelect('profile')}
                    className={`flex items-center justify-center gap-2 border py-3 text-sm transition-colors ${
                      activePage === 'profile'
                        ? 'border-[#C5A36A] text-[#C5A36A]'
                        : 'border-[#F2F0EA]/15 text-[#F2F0EA]'
                    }`}
                  >
                    <User className="h-4 w-4" strokeWidth={1.6} />
                    <span>{activeProfile ? activeProfile.name : 'Profile'}</span>
                  </button>
                </div>
                {!user && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenAuth('login');
                    }}
                    className="flex w-full items-center justify-center gap-2 border border-[#C5A36A]/55 py-3 text-[12px] uppercase tracking-[0.14em] text-[#C5A36A] transition-colors hover:bg-[#C5A36A] hover:text-[#090A0D]"
                  >
                    <LogIn className="h-4 w-4" strokeWidth={1.6} />
                    <span>Sign In / Create Account</span>
                  </button>
                )}
                <p className="text-xs tracking-[0.04em] text-[#A1A2A6]">
                  Discover Cinema. Find Your Stream.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
