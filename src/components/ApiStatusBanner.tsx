import { AlertCircle, KeyRound, RefreshCw } from 'lucide-react';
import type { ApiErrorPayload } from '../types/tmdb';

interface ApiStatusBannerProps {
  error: ApiErrorPayload;
  onRetry?: () => void;
  compact?: boolean;
}

export function ApiStatusBanner({ error, onRetry, compact = false }: ApiStatusBannerProps) {
  const isMissingToken = error.code === 'MISSING_API_TOKEN';
  const isUnauthorized = error.code === 'UNAUTHORIZED';

  const eyebrow = isMissingToken
    ? 'Configuration Required'
    : isUnauthorized
      ? 'Invalid Credentials'
      : error.code === 'RATE_LIMITED'
        ? 'Rate Limit'
        : 'Unable to Load Data';

  const heading = isMissingToken
    ? 'Connect The Movie Database'
    : isUnauthorized
      ? 'TMDB token rejected'
      : 'Live catalog request failed';

  if (compact) {
    return (
      <div
        role="alert"
        className="flex flex-col justify-between gap-4 border border-[#F2F0EA]/12 bg-[#111318] p-5 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          {isMissingToken || isUnauthorized ? (
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A36A]" strokeWidth={1.6} />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A36A]" strokeWidth={1.6} />
          )}
          <div>
            <p className="text-[13px] font-medium text-[#F2F0EA]">{heading}</p>
            <p className="mt-1 text-[12px] leading-[1.55] text-[#A1A2A6]">{error.message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-[2px] border border-[#C5A36A]/60 px-4 text-[12px] text-[#C5A36A] transition-colors hover:bg-[#C5A36A] hover:text-[#090A0D] sm:self-center"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      role="alert"
      className="mx-auto max-w-[720px] border border-[#F2F0EA]/12 bg-[#111318] p-8 sm:p-10"
    >
      <div className="flex items-center gap-2.5 text-[#C5A36A]">
        {isMissingToken || isUnauthorized ? (
          <KeyRound className="h-4 w-4" strokeWidth={1.6} />
        ) : (
          <AlertCircle className="h-4 w-4" strokeWidth={1.6} />
        )}
        <p className="text-[10px] font-medium uppercase tracking-[0.22em]">{eyebrow}</p>
      </div>

      <h2 className="font-editorial mt-3 text-[34px] font-medium leading-[1.06] text-[#F2F0EA] sm:text-[42px]">
        {heading}
      </h2>

      <p className="mt-3 text-[14px] leading-[1.7] text-[#A1A2A6]">{error.message}</p>

      {isMissingToken && (
        <div className="mt-6 border-t border-[#F2F0EA]/10 pt-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#F2F0EA]/85">
            Server-side setup
          </p>
          <ol className="mt-3 space-y-2.5 text-[13px] leading-[1.6] text-[#A1A2A6]">
            <li>
              1. Generate an <strong className="font-medium text-[#F2F0EA]">API Read Access Token</strong>{' '}
              in your TMDB account settings (<span className="font-mono-meta text-[#F2F0EA]/80">themoviedb.org/settings/api</span>).
            </li>
            <li>
              2. Add it as a server-side secret named{' '}
              <code className="font-mono-meta border border-[#F2F0EA]/15 bg-[#191B21] px-1.5 py-0.5 text-[12px] text-[#C5A36A]">
                TMDB_API_READ_ACCESS_TOKEN
              </code>
              . Never prefix it with <code className="font-mono-meta text-[#F2F0EA]/80">VITE_</code>.
            </li>
            <li>3. Restart or reload the app to begin fetching live movie, TV, and anime data.</li>
          </ol>
        </div>
      )}

      {onRetry && (
        <div className="mt-7">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-10 items-center gap-2 rounded-[2px] bg-[#C5A36A] px-5 text-[12px] font-medium tracking-[0.05em] text-[#090A0D] transition-colors hover:bg-[#D4B680]"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Check Again</span>
          </button>
        </div>
      )}
    </section>
  );
}
