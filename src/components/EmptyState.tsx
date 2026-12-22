import { ArrowRight } from 'lucide-react';

interface EmptyStateProps {
  eyebrow?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center border border-[#F2F0EA]/10 bg-[#111318] px-6 py-20 text-center">
      {eyebrow && (
        <p className="mb-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
          {eyebrow}
        </p>
      )}
      <h3 className="font-editorial text-[32px] font-medium leading-[1.1] text-[#F2F0EA] sm:text-[38px]">
        {title}
      </h3>
      <p className="mt-3 max-w-md text-[14px] leading-[1.65] text-[#A1A2A6]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-7 inline-flex h-10 items-center gap-2 rounded-[2px] border border-[#C5A36A] px-5 text-[12px] font-medium tracking-[0.06em] text-[#C5A36A] transition-colors hover:bg-[#C5A36A] hover:text-[#090A0D]"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
}
