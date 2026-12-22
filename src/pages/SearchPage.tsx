import { useEffect, useRef, useState } from 'react';
import { ApiStatusBanner } from '../components/ApiStatusBanner';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { PersonCard } from '../components/PersonCard';
import { PosterGrid } from '../components/PosterGrid';
import { SearchBar } from '../components/SearchBar';
import { aetherApi, ApiClientError } from '../services/api';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  SearchResponse,
  SearchScope,
  TmdbImageConfig,
} from '../types/tmdb';

interface SearchPageProps {
  query: string;
  onChangeQuery: (value: string) => void;
  onRecordRecent: (value: string) => void;
  recentSearches: string[];
  onClearRecent: () => void;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onExploreDetails: (item: CatalogCardItem) => void;
  onSelectPerson?: (personId: number) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
}

const SCOPE_TABS: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'Series' },
  { id: 'person', label: 'People' },
];

export function SearchPage({
  query,
  onChangeQuery,
  onRecordRecent,
  recentSearches,
  onClearRecent,
  languageCode,
  imageConfig,
  watchlistKeys,
  onExploreDetails,
  onSelectPerson,
  onToggleWatchlist,
}: SearchPageProps) {
  const [scope, setScope] = useState<SearchScope>('all');
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim());
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const lastRecordedQueryRef = useRef('');

  // Debounce keystrokes (350ms) to avoid unnecessary TMDB API calls
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!debouncedQuery) {
      lastRecordedQueryRef.current = '';
      setResponse(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    aetherApi
      .search({ query: debouncedQuery, scope, page: 1, language: languageCode }, controller.signal)
      .then((res) => {
        setResponse(res);
        if (lastRecordedQueryRef.current !== debouncedQuery) {
          lastRecordedQueryRef.current = debouncedQuery;
          onRecordRecent(debouncedQuery);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError) setError(err.payload);
        else {
          setError({
            code: 'NETWORK_ERROR',
            status: 0,
            message: 'Search request failed. Please try again.',
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQuery, scope, languageCode, retryToken, onRecordRecent]);

  const handleLoadMore = async () => {
    if (!response || loadingMore || response.page >= response.totalPages) return;
    setLoadingMore(true);
    try {
      const next = await aetherApi.search({
        query: debouncedQuery,
        scope,
        page: response.page + 1,
        language: languageCode,
      });
      setResponse((prev) => {
        if (!prev) return next;
        const movieKeys = new Set(prev.movies.map((m) => m.key));
        const tvKeys = new Set(prev.tv.map((t) => t.key));
        const personIds = new Set(prev.people.map((p) => p.id));
        return {
          ...next,
          movies: [...prev.movies, ...next.movies.filter((m) => !movieKeys.has(m.key))],
          tv: [...prev.tv, ...next.tv.filter((t) => !tvKeys.has(t.key))],
          people: [...prev.people, ...next.people.filter((p) => !personIds.has(p.id))],
        };
      });
    } catch (err) {
      if (err instanceof ApiClientError) setError(err.payload);
      else {
        setError({
          code: 'NETWORK_ERROR',
          status: 0,
          message: 'Failed to load more search results.',
        });
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const hasAnyResults =
    response &&
    (response.movies.length > 0 || response.tv.length > 0 || response.people.length > 0);

  return (
    <div className="mx-auto min-h-[75vh] max-w-[1440px] px-5 pb-16 pt-28 sm:px-8 lg:px-12 lg:pt-32">
      <header className="mb-10 max-w-2xl">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
          TMDB Multi-Search
        </p>
        <h1 className="font-editorial text-[44px] font-medium leading-[1.02] text-[#F2F0EA] sm:text-[56px]">
          Search
        </h1>
        <p className="mt-3 text-[15px] leading-[1.65] text-[#A1A2A6]">
          Search real movies, television series, and cast or crew worldwide with debounced live
          lookup.
        </p>
      </header>

      <div className="mb-8 max-w-3xl">
        <SearchBar
          value={query}
          onChange={onChangeQuery}
          onSubmit={(val) => {
            const trimmed = val.trim();
            setDebouncedQuery(trimmed);
            if (trimmed && lastRecordedQueryRef.current !== trimmed) {
              lastRecordedQueryRef.current = trimmed;
              onRecordRecent(trimmed);
            }
          }}
          placeholder="Search movies, series, anime, actors, or directors"
          autoFocus
        />

        {recentSearches.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px]">
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">Recent</span>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => onChangeQuery(term)}
                className="text-[#F2F0EA]/80 underline decoration-[#F2F0EA]/20 underline-offset-4 transition-colors hover:text-[#C5A36A] hover:decoration-[#C5A36A]"
              >
                {term}
              </button>
            ))}
            <button
              type="button"
              onClick={onClearRecent}
              className="ml-auto text-[11px] text-[#A1A2A6] transition-colors hover:text-[#F2F0EA]"
            >
              Clear history
            </button>
          </div>
        )}
      </div>

      <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#F2F0EA]/10 pb-3">
        <div className="flex items-center gap-6" role="tablist" aria-label="Search scope">
          {SCOPE_TABS.map((tab) => {
            const active = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScope(tab.id)}
                className={`text-[12px] uppercase tracking-[0.08em] transition-colors ${
                  active ? 'font-medium text-[#C5A36A]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {response && (
          <span className="font-mono-meta text-[12px] text-[#A1A2A6]">
            {response.totalResults.toLocaleString()} Matches
          </span>
        )}
      </div>

      {!debouncedQuery ? (
        <EmptyState
          eyebrow="Ready"
          title="Search the global catalog"
          description="Type a film title, television series, director, or actor name to query TMDB."
        />
      ) : error ? (
        <ApiStatusBanner
          error={error}
          onRetry={() => setRetryToken((prev) => prev + 1)}
        />
      ) : loading ? (
        <LoadingState count={10} />
      ) : hasAnyResults ? (
        <div className="space-y-14">
          {response.movies.length > 0 && (
            <section>
              <h2 className="font-editorial mb-6 border-b border-[#F2F0EA]/10 pb-3 text-[28px] text-[#F2F0EA]">
                Movies
              </h2>
              <PosterGrid
                items={response.movies}
                watchlistKeys={watchlistKeys}
                imageConfig={imageConfig}
                onSelect={onExploreDetails}
                onToggleWatchlist={onToggleWatchlist}
              />
            </section>
          )}

          {response.tv.length > 0 && (
            <section>
              <h2 className="font-editorial mb-6 border-b border-[#F2F0EA]/10 pb-3 text-[28px] text-[#F2F0EA]">
                TV Series
              </h2>
              <PosterGrid
                items={response.tv}
                watchlistKeys={watchlistKeys}
                imageConfig={imageConfig}
                onSelect={onExploreDetails}
                onToggleWatchlist={onToggleWatchlist}
              />
            </section>
          )}

          {response.people.length > 0 && (
            <section>
              <h2 className="font-editorial mb-6 border-b border-[#F2F0EA]/10 pb-3 text-[28px] text-[#F2F0EA]">
                People
              </h2>
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
                {response.people.map((person) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    imageConfig={imageConfig}
                    onSelect={onSelectPerson}
                  />
                ))}
              </div>
            </section>
          )}

          {response.page < response.totalPages && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="h-11 rounded-[2px] border border-[#F2F0EA]/20 px-8 text-[12px] uppercase tracking-[0.12em] text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A] disabled:opacity-50"
              >
                {loadingMore
                  ? 'Loading…'
                  : `Load More (Page ${response.page + 1} of ${response.totalPages})`}
              </button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          eyebrow="No Results"
          title="No matches found"
          description={`TMDB returned no results for "${debouncedQuery}". Try an alternate title or broader search term.`}
          actionLabel="Clear Search"
          onAction={() => onChangeQuery('')}
        />
      )}
    </div>
  );
}
