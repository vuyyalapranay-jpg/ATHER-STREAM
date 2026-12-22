import { useEffect, useState } from 'react';
import { Film, User } from 'lucide-react';
import type { TmdbImageConfig } from '../types/tmdb';
import { buildTmdbImageUrl } from '../services/tmdb/config';

interface MediaArtworkProps {
  path: string | null | undefined;
  alt: string;
  variant: 'poster' | 'backdrop' | 'profile';
  imageConfig?: TmdbImageConfig | null;
  className?: string;
  priority?: boolean;
  fallbackTitle?: string;
}

export function MediaArtwork({
  path,
  alt,
  variant,
  imageConfig,
  className = '',
  priority = false,
  fallbackTitle,
}: MediaArtworkProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [path]);

  const size =
    variant === 'poster' ? 'w500' : variant === 'backdrop' ? 'w1280' : 'w185';
  const src = buildTmdbImageUrl(imageConfig, path, size);

  const srcSet = (() => {
    if (!path) return undefined;
    if (variant === 'poster') {
      const s342 = buildTmdbImageUrl(imageConfig, path, 'w342');
      const s500 = buildTmdbImageUrl(imageConfig, path, 'w500');
      const s780 = buildTmdbImageUrl(imageConfig, path, 'w780');
      return [s342 && `${s342} 342w`, s500 && `${s500} 500w`, s780 && `${s780} 780w`]
        .filter(Boolean)
        .join(', ');
    }
    if (variant === 'backdrop') {
      const s780 = buildTmdbImageUrl(imageConfig, path, 'w780');
      const s1280 = buildTmdbImageUrl(imageConfig, path, 'w1280');
      return [s780 && `${s780} 780w`, s1280 && `${s1280} 1280w`].filter(Boolean).join(', ');
    }
    return undefined;
  })();

  const sizes =
    variant === 'poster'
      ? '(max-width: 640px) 46vw, (max-width: 1024px) 28vw, 220px'
      : variant === 'backdrop'
        ? '100vw'
        : '160px';

  if (!src || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[#14161C] p-4 text-center text-[#A1A2A6] ${className}`}
        role="img"
        aria-label={alt}
      >
        {variant === 'profile' ? (
          <User className="h-7 w-7 text-[#A1A2A6]/55" strokeWidth={1.3} />
        ) : (
          <Film className="mb-2.5 h-6 w-6 text-[#C5A36A]/65" strokeWidth={1.4} />
        )}
        {fallbackTitle && variant !== 'profile' && (
          <span className="font-editorial line-clamp-3 text-[18px] leading-[1.15] text-[#F2F0EA]/80">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      srcSet={srcSet || undefined}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
