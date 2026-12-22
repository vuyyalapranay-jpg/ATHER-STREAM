import { Bookmark, Check } from 'lucide-react';

interface WatchlistButtonProps {
  saved: boolean;
  onToggle: () => void;
  variant?: 'icon' | 'inline';
  titleLabel?: string;
}

export function WatchlistButton({
  saved,
  onToggle,
  variant = 'icon',
  titleLabel,
}: WatchlistButtonProps) {
  const ariaLabel = saved
    ? `Remove ${titleLabel ?? 'title'} from watchlist`
    : `Add ${titleLabel ?? 'title'} to watchlist`;

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        aria-pressed={saved}
        aria-label={ariaLabel}
        className={`inline-flex h-10 items-center gap-2 rounded-[2px] border px-4 text-[12px] font-medium tracking-[0.05em] transition-colors ${
          saved
            ? 'border-[#C5A36A] bg-[#C5A36A]/15 text-[#C5A36A]'
            : 'border-[#F2F0EA]/22 bg-transparent text-[#F2F0EA] hover:border-[#C5A36A] hover:text-[#C5A36A]'
        }`}
      >
        {saved ? (
          <Check className="h-3.5 w-3.5" strokeWidth={2} />
        ) : (
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.6} />
        )}
        <span>{saved ? 'In Watchlist' : 'Watchlist'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={saved}
      aria-label={ariaLabel}
      title={saved ? 'Remove from watchlist' : 'Add to watchlist'}
      className={`flex h-8 w-8 items-center justify-center rounded-[2px] border transition-colors ${
        saved
          ? 'border-[#C5A36A] bg-[#090A0D]/90 text-[#C5A36A]'
          : 'border-[#F2F0EA]/25 bg-[#090A0D]/80 text-[#F2F0EA] hover:border-[#C5A36A] hover:text-[#C5A36A]'
      }`}
    >
      {saved ? (
        <Check className="h-3.5 w-3.5" strokeWidth={2} />
      ) : (
        <Bookmark className="h-3.5 w-3.5" strokeWidth={1.6} />
      )}
    </button>
  );
}
