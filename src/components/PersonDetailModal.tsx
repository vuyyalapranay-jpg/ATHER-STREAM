import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { aetherApi, ApiClientError } from '../services/api';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  PersonDetail,
  TmdbImageConfig,
} from '../types/tmdb';
import { ApiStatusBanner } from './ApiStatusBanner';
import { MediaArtwork } from './MediaArtwork';
import { MovieCard } from './MovieCard';

interface PersonDetailModalProps {
  personId: number | null;
  languageCode: string;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  onSelectCredit: (item: CatalogCardItem) => void;
  onClose: () => void;
}

export function PersonDetailModal({
  personId,
  languageCode,
  imageConfig,
  watchlistKeys,
  onToggleWatchlist,
  onSelectCredit,
  onClose,
}: PersonDetailModalProps) {
  const [person, setPerson] = useState<PersonDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiErrorPayload | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (personId === null) {
      setPerson(null);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    aetherApi
      .getPersonDetail(personId, languageCode)
      .then((data) => {
        if (!cancelled) {
          setPerson(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (err instanceof ApiClientError) setError(err.payload);
          else {
            setError({
              code: 'NETWORK_ERROR',
              status: 0,
              message: 'Unable to load person details right now.',
            });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [personId, languageCode, retryToken]);

  useEffect(() => {
    if (personId === null) return;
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
  }, [personId, onClose]);

  return (
    <AnimatePresence>
      {personId !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090A0D]/90 p-0 sm:p-6"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={person?.name || 'Person details'}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="scrollbar-editorial relative max-h-screen w-full max-w-4xl overflow-y-auto rounded-[2px] border border-[#F2F0EA]/14 bg-[#111318] sm:max-h-[90vh]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close person details"
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-[2px] border border-[#F2F0EA]/15 bg-[#090A0D]/80 text-[#F2F0EA] transition-colors hover:border-[#C5A36A] hover:text-[#C5A36A]"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <div className="p-6 sm:p-8 lg:p-10">
              {loading ? (
                <div className="space-y-6">
                  <div className="grid gap-6 sm:grid-cols-[200px_1fr]">
                    <div className="skeleton-matte aspect-[2/3] w-full rounded-[2px]" />
                    <div className="space-y-4">
                      <div className="skeleton-matte h-4 w-24" />
                      <div className="skeleton-matte h-10 w-64" />
                      <div className="skeleton-matte h-24 w-full" />
                    </div>
                  </div>
                </div>
              ) : error ? (
                <div className="py-4 pr-10">
                  <ApiStatusBanner
                    error={error}
                    onRetry={() => setRetryToken((prev) => prev + 1)}
                  />
                </div>
              ) : person ? (
                <div className="space-y-10">
                  <div className="grid gap-6 sm:grid-cols-[200px_1fr] sm:gap-8">
                    <div className="mx-auto aspect-[2/3] w-44 overflow-hidden rounded-[2px] border border-[#F2F0EA]/10 bg-[#191B21] sm:mx-0 sm:w-full">
                      {person.profilePath || !person.profileUrl ? (
                        <MediaArtwork
                          path={person.profilePath}
                          alt={person.name}
                          variant="profile"
                          imageConfig={imageConfig}
                          priority
                        />
                      ) : (
                        <img
                          src={person.profileUrl}
                          alt={person.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 space-y-5 pr-8">
                      <div>
                        {person.knownForDepartment && (
                          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
                            {person.knownForDepartment}
                          </p>
                        )}
                        <h2 className="font-editorial text-[34px] font-medium leading-[1.05] text-[#F2F0EA] sm:text-[42px]">
                          {person.name}
                        </h2>
                      </div>

                      {(person.birthday || person.deathday || person.placeOfBirth) && (
                        <dl className="grid grid-cols-1 gap-4 border-y border-[#F2F0EA]/10 py-4 text-[13px] sm:grid-cols-3">
                          {person.birthday && (
                            <div>
                              <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                                Born
                              </dt>
                              <dd className="font-mono-meta mt-1 text-[#F2F0EA]">
                                {person.birthday}
                              </dd>
                            </div>
                          )}
                          {person.deathday && (
                            <div>
                              <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                                Died
                              </dt>
                              <dd className="font-mono-meta mt-1 text-[#F2F0EA]">
                                {person.deathday}
                              </dd>
                            </div>
                          )}
                          {person.placeOfBirth && (
                            <div className="sm:col-span-2">
                              <dt className="text-[10px] uppercase tracking-[0.18em] text-[#A1A2A6]">
                                Place of Birth
                              </dt>
                              <dd className="mt-1 text-[#F2F0EA]">{person.placeOfBirth}</dd>
                            </div>
                          )}
                        </dl>
                      )}

                      <div>
                        <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#C5A36A]">
                          Biography
                        </h3>
                        <p className="whitespace-pre-line text-[14px] leading-[1.7] text-[#D8D6D0]">
                          {person.biography || 'No biography is currently available on TMDB.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#F2F0EA]/10 pt-8">
                    <h3 className="font-editorial mb-5 text-[24px] text-[#F2F0EA]">
                      Known For &amp; Credits
                    </h3>
                    {person.credits.length > 0 ? (
                      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                        {person.credits.map((item) => (
                          <MovieCard
                            key={item.key}
                            item={item}
                            saved={watchlistKeys.has(item.key)}
                            imageConfig={imageConfig}
                            onSelect={onSelectCredit}
                            onToggleWatchlist={onToggleWatchlist}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13px] text-[#A1A2A6]">
                        No credits listed on TMDB for this person.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
