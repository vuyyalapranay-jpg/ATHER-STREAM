import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Star, X } from 'lucide-react';
import { aetherApi, ApiClientError } from '../services/api';
import { buildProviderLogoUrl, getMediaKey, WORLDWIDE_REGIONS } from '../services/tmdb/config';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  CastMember,
  CrewMember,
  MediaType,
  MovieDetail,
  TmdbImageConfig,
  TvSeriesDetail,
  WatchProviderEntry,
  WatchProviderRegionResult,
} from '../types/tmdb';
import { ApiStatusBanner } from './ApiStatusBanner';
import { MediaArtwork } from './MediaArtwork';
import { MovieCard } from './MovieCard';
import { WatchlistButton } from './WatchlistButton';

export type DetailTab = 'overview' | 'credits' | 'availability' | 'related';

interface TitleDetailModalProps {
  target: { mediaType: MediaType; id: number; seed?: CatalogCardItem } | null;
  initialTab: DetailTab;
  regionCode: string;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onChangeRegion: (code: string) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  onSelectRelated: (item: CatalogCardItem) => void;
  onClose: () => void;
}

function formatRuntime(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatCurrency(amount: number): string | null {
  if (!amount || amount <= 0) return null;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function ProviderGroup({
  label,
  entries,
  imageConfig,
  watchLink,
}: {
  label: string;
  entries: WatchProviderEntry[];
  imageConfig?: TmdbImageConfig | null;
  watchLink?: string | null;
}) {
  if (entries.length === 0) return null;
  return (
    <div>
      <h4 className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#A1A2A6]">
        {label}
      </h4>
      <div className="flex flex-wrap gap-2.5">
        {entries.map((entry) => {
          const logoUrl = buildProviderLogoUrl(entry.logoPath, imageConfig);
          const content = (
            <>
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt=""
                  className="h-6 w-6 rounded-[2px] object-cover"
                  loading="lazy"
                />
              )}
              <span className="text-[13px] text-[#F2F0EA]">{entry.providerName}</span>
              {watchLink && (
                <ExternalLink
                  className="h-3 w-3 text-[#A1A2A6] transition-colors group-hover:text-[#C5A36A]"
                  strokeWidth={1.6}
                />
              )}
            </>
          );

          if (watchLink) {
            return (
              <a
                key={`${label}-${entry.providerId}`}
                href={watchLink}
                target="_blank"
                rel="noopener noreferrer"
                title={`View ${entry.providerName} availability on TMDB`}
                className="group flex items-center gap-2.5 rounded-[2px] border border-[#F2F0EA]/12 bg-[#191B21] px-3 py-2 transition-colors hover:border-[#C5A36A]/65 hover:bg-[#20232A]"
              >
                {content}
              </a>
            );
          }

          return (
            <div
              key={`${label}-${entry.providerId}`}
              className="flex items-center gap-2.5 rounded-[2px] border border-[#F2F0EA]/12 bg-[#191B21] px-3 py-2"
            >
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CastAndCrewView({
  cast,
  crew,
  imageConfig,
}: {
  cast: CastMember[];
  crew: CrewMember[];
  imageConfig?: TmdbImageConfig | null;
}) {
  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-[#C5A36A]">
          Cast
        </h3>
        {cast.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {cast.map((member) => (
              <div key={`${member.id}-${member.character}`} className="flex flex-col">
                <div className="aspect-[2/3] overflow-hidden rounded-[2px] border border-[#F2F0EA]/[0.08] bg-[#191B21]">
                  <MediaArtwork
                    path={member.profilePath}
                    alt={member.name}
                    variant="profile"
                    imageConfig={imageConfig}
                  />
                </div>
                <p className="mt-2 truncate text-[13px] font-medium text-[#F2F0EA]">
                  {member.name}
                </p>
                {member.character && (
                  <p className="truncate text-[11px] text-[#A1A2A6]">{member.character}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[#A1A2A6]">No cast credits listed on TMDB.</p>
        )}
      </div>

      {crew.length > 0 && (
        <div className="border-t border-[#F2F0EA]/10 pt-6">
          <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-[#C5A36A]">
            Key Crew
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {crew.map((member) => (
              <div
                key={`${member.id}-${member.job}`}
                className="border border-[#F2F0EA]/[0.08] bg-[#191B21]/60 px-4 py-3"
              >
                <p className="text-[13px] font-medium text-[#F2F0EA]">{member.name}</p>
                <p className="mt-0.5 text-[11px] text-[#A1A2A6]">{member.job}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function WatchAvailabilityView({
  providers,
  regionCode,
  imageConfig,
  onChangeRegion,
}: {
  providers: WatchProviderRegionResult | null;
  regionCode: string;
  imageConfig?: TmdbImageConfig | null;
  onChangeRegion: (code: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-[14px] font-medium text-[#F2F0EA]">
            Regional streaming availability
          </h3>
          <p className="mt-1 text-[12px] text-[#A1A2A6]">
            Live regional listings supplied by JustWatch via TMDB. Availability differs by country.
          </p>
        </div>
        <select
          value={regionCode}
          onChange={(e) => onChangeRegion(e.target.value)}
          aria-label="Select streaming region"
          className="h-9 shrink-0 rounded-[2px] border border-[#F2F0EA]/18 bg-[#191B21] px-3 text-[12px] text-[#F2F0EA] focus:border-[#C5A36A] focus:outline-none"
        >
          {WORLDWIDE_REGIONS.map((region) => (
            <option key={region.code} value={region.code}>
              {region.label}
            </option>
          ))}
        </select>
      </div>

      {providers ? (
        <div className="space-y-5 border border-[#F2F0EA]/10 bg-[#0D0F14] p-5">
          <ProviderGroup
            label="Stream (Subscription)"
            entries={providers.flatrate}
            imageConfig={imageConfig}
            watchLink={providers.link}
          />
          <ProviderGroup
            label="Free"
            entries={providers.free}
            imageConfig={imageConfig}
            watchLink={providers.link}
          />
          <ProviderGroup
            label="Free With Ads"
            entries={providers.ads}
            imageConfig={imageConfig}
            watchLink={providers.link}
          />
          <ProviderGroup
            label="Rent"
            entries={providers.rent}
            imageConfig={imageConfig}
            watchLink={providers.link}
          />
          <ProviderGroup
            label="Buy"
            entries={providers.buy}
            imageConfig={imageConfig}
            watchLink={providers.link}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F0EA]/10 pt-4">
            <span className="text-[11px] text-[#A1A2A6]">
              Attribution: Listings by JustWatch via TMDB
            </span>
            {providers.link && (
              <a
                href={providers.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] text-[#C5A36A] hover:underline"
              >
                <span>View full regional listings on TMDB</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-[#F2F0EA]/10 bg-[#191B21]/40 px-5 py-8 text-center text-[13px] text-[#A1A2A6]">
          No legal streaming, rental, or purchase providers are currently listed by TMDB for{' '}
          <strong className="font-medium text-[#F2F0EA]">{regionCode}</strong>.
        </div>
      )}
    </div>
  );
}

export function TitleDetailModal({
  target,
  initialTab,
  regionCode,
  languageCode,
  imageConfig,
  watchlistKeys,
  onChangeRegion,
  onToggleWatchlist,
  onSelectRelated,
  onClose,
}: TitleDetailModalProps) {
  const [tab, setTab] = useState<DetailTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [movieDetail, setMovieDetail] = useState<MovieDetail | null>(null);
  const [tvDetail, setTvDetail] = useState<TvSeriesDetail | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [target?.mediaType, target?.id, initialTab]);

  useEffect(() => {
    if (!target) {
      setMovieDetail(null);
      setTvDetail(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        if (target.mediaType === 'movie') {
          const data = await aetherApi.getMovieDetail(target.id, regionCode, languageCode);
          if (!cancelled) {
            setMovieDetail(data);
            setTvDetail(null);
          }
        } else {
          const data = await aetherApi.getTvDetail(target.id, regionCode, languageCode);
          if (!cancelled) {
            setTvDetail(data);
            setMovieDetail(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiClientError) setError(err.payload);
          else {
            setError({
              code: 'NETWORK_ERROR',
              status: 0,
              message: 'Unable to load details right now.',
            });
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [target?.mediaType, target?.id, regionCode, languageCode]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [target, onClose]);

  const cardSnapshot: CatalogCardItem | null = (() => {
    if (movieDetail) {
      return {
        key: getMediaKey('movie', movieDetail.id),
        id: movieDetail.id,
        mediaType: 'movie',
        title: movieDetail.title,
        originalTitle: movieDetail.originalTitle,
        overview: movieDetail.overview,
        posterPath: movieDetail.posterPath,
        backdropPath: movieDetail.backdropPath,
        date: movieDetail.releaseDate,
        year: movieDetail.releaseDate.slice(0, 4) || '—',
        genreIds: movieDetail.genres.map((g) => g.id),
        voteAverage: movieDetail.voteAverage,
        voteCount: movieDetail.voteCount,
        originalLanguage: movieDetail.originalLanguage,
        popularity: movieDetail.popularity,
        isAnime: movieDetail.isAnime,
      };
    }
    if (tvDetail) {
      return {
        key: getMediaKey('tv', tvDetail.id),
        id: tvDetail.id,
        mediaType: 'tv',
        title: tvDetail.name,
        originalTitle: tvDetail.originalName,
        overview: tvDetail.overview,
        posterPath: tvDetail.posterPath,
        backdropPath: tvDetail.backdropPath,
        date: tvDetail.firstAirDate,
        year: tvDetail.firstAirDate.slice(0, 4) || '—',
        genreIds: tvDetail.genres.map((g) => g.id),
        voteAverage: tvDetail.voteAverage,
        voteCount: tvDetail.voteCount,
        originalLanguage: tvDetail.originalLanguage,
        popularity: tvDetail.popularity,
        isAnime: tvDetail.isAnime,
        numberOfSeasons: tvDetail.numberOfSeasons,
        numberOfEpisodes: tvDetail.numberOfEpisodes,
        originCountry: tvDetail.originCountry,
      };
    }
    return target?.seed ?? null;
  })();

  const isSaved = cardSnapshot ? watchlistKeys.has(cardSnapshot.key) : false;
  const activeTitle = movieDetail?.title ?? tvDetail?.name ?? target?.seed?.title ?? '';
  const activeOriginalTitle =
    movieDetail?.originalTitle ?? tvDetail?.originalName ?? target?.seed?.originalTitle ?? '';
  const activeTagline = movieDetail?.tagline ?? tvDetail?.tagline ?? '';
  const activeBackdrop =
    movieDetail?.backdropPath ??
    tvDetail?.backdropPath ??
    movieDetail?.posterPath ??
    tvDetail?.posterPath ??
    target?.seed?.backdropPath ??
    target?.seed?.posterPath;
  const activeOverview = movieDetail?.overview ?? tvDetail?.overview ?? target?.seed?.overview ?? '';
  const activeGenres = movieDetail?.genres ?? tvDetail?.genres ?? [];
  const activeRating = movieDetail?.voteAverage ?? tvDetail?.voteAverage ?? target?.seed?.voteAverage ?? 0;
  const activeVotes = movieDetail?.voteCount ?? tvDetail?.voteCount ?? target?.seed?.voteCount ?? 0;
  const relatedItems =
    movieDetail
      ? movieDetail.recommendations.length > 0
        ? movieDetail.recommendations
        : movieDetail.similar
      : tvDetail
        ? tvDetail.recommendations.length > 0
          ? tvDetail.recommendations
          : tvDetail.similar
        : [];

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A0D]/90 p-0 sm:p-6"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={activeTitle || 'Title details'}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="scrollbar-editorial relative max-h-screen w-full max-w-5xl overflow-y-auto border border-[#F2F0EA]/12 bg-[#111318] sm:max-h-[92vh] sm:rounded-[2px]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail view"
              className="absolute right-4 top-4 z-30 flex h-9 w-9 items-center justify-center border border-[#F2F0EA]/20 bg-[#090A0D]/85 text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A]"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>

            {/* Backdrop header */}
            <div className="relative aspect-[16/7] w-full overflow-hidden bg-[#090A0D] sm:aspect-[21/8]">
              <MediaArtwork
                path={activeBackdrop}
                alt={activeTitle}
                variant="backdrop"
                imageConfig={imageConfig}
                priority
              />
              <div className="hero-scrim-left absolute inset-0" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111318] via-transparent to-transparent" />
              <div className="absolute bottom-5 left-6 right-16 sm:left-8">
                <p className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
                  {target.mediaType === 'tv' ? 'TV Series' : 'Feature Film'}
                  {(movieDetail?.isAnime || tvDetail?.isAnime || target.seed?.isAnime) && ' · Anime'}
                </p>
                <h2 className="font-editorial text-[32px] font-medium leading-[1.03] text-[#F2F0EA] sm:text-[46px]">
                  {activeTitle || 'Loading…'}
                </h2>
                {activeTagline && (
                  <p className="mt-1.5 text-[13px] italic text-[#D8D6D0]/85">{activeTagline}</p>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {/* Metadata bar + Watchlist */}
              <div className="flex flex-col justify-between gap-4 border-b border-[#F2F0EA]/10 pb-5 sm:flex-row sm:items-center">
                <div className="font-mono-meta flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#A1A2A6]">
                  {movieDetail?.releaseDate && (
                    <span className="text-[#F2F0EA]">{movieDetail.releaseDate}</span>
                  )}
                  {tvDetail?.firstAirDate && (
                    <span className="text-[#F2F0EA]">
                      {tvDetail.firstAirDate.slice(0, 4)}
                      {tvDetail.lastAirDate ? `–${tvDetail.lastAirDate.slice(0, 4)}` : ''}
                    </span>
                  )}
                  {movieDetail?.runtime ? <span>· {formatRuntime(movieDetail.runtime)}</span> : null}
                  {tvDetail ? (
                    <span>
                      · {tvDetail.numberOfSeasons} {tvDetail.numberOfSeasons === 1 ? 'Season' : 'Seasons'} /{' '}
                      {tvDetail.numberOfEpisodes} Episodes
                    </span>
                  ) : null}
                  {(movieDetail?.certification || tvDetail?.contentRating) && (
                    <span className="border border-[#F2F0EA]/20 px-1.5 py-0.5 text-[10px] text-[#F2F0EA]">
                      {movieDetail?.certification ?? tvDetail?.contentRating}
                    </span>
                  )}
                  {activeRating > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#C5A36A]">
                      <Star className="h-3 w-3 fill-[#C5A36A]" strokeWidth={1.5} />
                      {activeRating.toFixed(1)}
                      <span className="text-[#A1A2A6]">({activeVotes.toLocaleString()})</span>
                    </span>
                  )}
                </div>

                {cardSnapshot && (
                  <WatchlistButton
                    variant="inline"
                    saved={isSaved}
                    onToggle={() => onToggleWatchlist(cardSnapshot)}
                    titleLabel={cardSnapshot.title}
                  />
                )}
              </div>

              {/* Detail tabs */}
              <div className="rail-scroll mt-5 flex items-center gap-7 overflow-x-auto border-b border-[#F2F0EA]/10">
                {(
                  [
                    { id: 'overview', label: 'Overview' },
                    { id: 'credits', label: 'Cast & Crew' },
                    { id: 'availability', label: 'Where to Watch' },
                    { id: 'related', label: `Recommended (${relatedItems.length})` },
                  ] as Array<{ id: DetailTab; label: string }>
                ).map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative shrink-0 whitespace-nowrap pb-3 text-[12px] uppercase tracking-[0.1em] transition-colors ${
                        active ? 'font-medium text-[#C5A36A]' : 'text-[#A1A2A6] hover:text-[#F2F0EA]'
                      }`}
                    >
                      {item.label}
                      {active && (
                        <span className="absolute inset-x-0 bottom-[-1px] h-[1px] bg-[#C5A36A]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6">
                {loading ? (
                  <div className="space-y-4 py-4">
                    <div className="skeleton-matte h-4 w-full" />
                    <div className="skeleton-matte h-4 w-11/12" />
                    <div className="skeleton-matte h-4 w-3/4" />
                  </div>
                ) : error ? (
                  <ApiStatusBanner error={error} compact />
                ) : tab === 'overview' ? (
                  <div className="grid gap-8 md:grid-cols-[1fr_260px]">
                    <div className="space-y-6">
                      <p className="text-[15px] leading-[1.75] text-[#D8D6D0]">
                        {activeOverview || 'No synopsis is currently available on TMDB.'}
                      </p>

                      {activeGenres.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {activeGenres.map((genre) => (
                            <span
                              key={genre.id}
                              className="border border-[#F2F0EA]/14 px-2.5 py-1 text-[11px] tracking-[0.06em] text-[#A1A2A6]"
                            >
                              {genre.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Dedicated TV Seasons Breakdown */}
                      {tvDetail && tvDetail.seasons.length > 0 && (
                        <div className="border-t border-[#F2F0EA]/10 pt-6">
                          <h3 className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-[#C5A36A]">
                            Seasons
                          </h3>
                          <div className="divide-y divide-[#F2F0EA]/[0.08] border border-[#F2F0EA]/10 bg-[#0D0F14]">
                            {tvDetail.seasons.map((season) => (
                              <div
                                key={season.id}
                                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-[#F2F0EA]">{season.name}</p>
                                  {season.airDate && (
                                    <p className="font-mono-meta text-[11px] text-[#A1A2A6]">
                                      {season.airDate}
                                    </p>
                                  )}
                                </div>
                                <span className="font-mono-meta text-[12px] text-[#C5A36A]">
                                  {season.episodeCount} ep
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <dl className="space-y-4 border-t border-[#F2F0EA]/10 pt-5 text-[13px] md:border-l md:border-t-0 md:pl-6 md:pt-0">
                      {activeOriginalTitle && activeOriginalTitle !== activeTitle && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Original Title
                          </dt>
                          <dd className="mt-1 text-[#F2F0EA]">{activeOriginalTitle}</dd>
                        </div>
                      )}
                      {movieDetail?.director && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Director
                          </dt>
                          <dd className="mt-1 text-[#F2F0EA]">{movieDetail.director.name}</dd>
                        </div>
                      )}
                      {tvDetail && tvDetail.createdBy.length > 0 && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Created By
                          </dt>
                          <dd className="mt-1 text-[#F2F0EA]">
                            {tvDetail.createdBy.map((c) => c.name).join(', ')}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                          Status
                        </dt>
                        <dd className="mt-1 text-[#F2F0EA]">
                          {movieDetail?.status ?? tvDetail?.status ?? 'Unknown'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                          Original Language
                        </dt>
                        <dd className="mt-1 uppercase text-[#F2F0EA]">
                          {movieDetail?.originalLanguage ?? tvDetail?.originalLanguage ?? '—'}
                        </dd>
                      </div>
                      {(movieDetail?.productionCountries ?? tvDetail?.productionCountries ?? []).length > 0 && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Country
                          </dt>
                          <dd className="mt-1 text-[#F2F0EA]/90">
                            {(movieDetail?.productionCountries ?? tvDetail?.productionCountries ?? [])
                              .map((c) => c.name)
                              .join(', ')}
                          </dd>
                        </div>
                      )}
                      {tvDetail && tvDetail.networks.length > 0 && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Networks
                          </dt>
                          <dd className="mt-1 text-[#F2F0EA]/90">
                            {tvDetail.networks.map((n) => n.name).join(', ')}
                          </dd>
                        </div>
                      )}
                      {(movieDetail?.productionCompanies ?? tvDetail?.productionCompanies ?? []).length > 0 && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Production
                          </dt>
                          <dd className="mt-1 leading-[1.5] text-[#F2F0EA]/85">
                            {(movieDetail?.productionCompanies ?? tvDetail?.productionCompanies ?? [])
                              .slice(0, 4)
                              .map((c) => c.name)
                              .join(', ')}
                          </dd>
                        </div>
                      )}
                      {movieDetail && formatCurrency(movieDetail.budget) && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Budget
                          </dt>
                          <dd className="font-mono-meta mt-1 text-[#F2F0EA]/90">
                            {formatCurrency(movieDetail.budget)}
                          </dd>
                        </div>
                      )}
                      {movieDetail && formatCurrency(movieDetail.revenue) && (
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                            Box Office
                          </dt>
                          <dd className="font-mono-meta mt-1 text-[#F2F0EA]/90">
                            {formatCurrency(movieDetail.revenue)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                ) : tab === 'credits' ? (
                  <CastAndCrewView
                    cast={movieDetail?.cast ?? tvDetail?.cast ?? []}
                    crew={movieDetail?.crew ?? tvDetail?.crew ?? []}
                    imageConfig={imageConfig}
                  />
                ) : tab === 'availability' ? (
                  <WatchAvailabilityView
                    providers={movieDetail?.watchProviders ?? tvDetail?.watchProviders ?? null}
                    regionCode={regionCode}
                    imageConfig={imageConfig}
                    onChangeRegion={onChangeRegion}
                  />
                ) : relatedItems.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                    {relatedItems.slice(0, 8).map((rel) => (
                      <MovieCard
                        key={rel.key}
                        item={rel}
                        saved={watchlistKeys.has(rel.key)}
                        imageConfig={imageConfig}
                        onSelect={onSelectRelated}
                        onToggleWatchlist={onToggleWatchlist}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="py-6 text-[13px] text-[#A1A2A6]">
                    No related recommendations returned by TMDB for this title yet.
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
