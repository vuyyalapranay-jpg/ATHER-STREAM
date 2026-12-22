import { useRef, type ReactNode } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

interface ContentRailProps {
  id?: string;
  eyebrow?: string;
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: ReactNode;
}

export function ContentRail({
  id,
  eyebrow,
  title,
  actionLabel,
  onAction,
  children,
}: ContentRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.72, 320);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section id={id} className="group/rail relative py-8 sm:py-10">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-[#F2F0EA]/10 pb-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#C5A36A]">
                {eyebrow}
              </p>
            )}
            <h2 className="font-editorial text-[28px] font-medium leading-[1.08] tracking-[-0.01em] text-[#F2F0EA] sm:text-[34px]">
              {title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] tracking-[0.06em] text-[#A1A2A6] transition-colors hover:text-[#C5A36A]"
              >
                <span>{actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            )}

            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                aria-label={`Scroll ${title} left`}
                className="flex h-8 w-8 items-center justify-center border border-[#F2F0EA]/12 text-[#A1A2A6] transition-colors hover:border-[#C5A36A] hover:text-[#F2F0EA]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                aria-label={`Scroll ${title} right`}
                className="flex h-8 w-8 items-center justify-center border border-[#F2F0EA]/12 text-[#A1A2A6] transition-colors hover:border-[#C5A36A] hover:text-[#F2F0EA]"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="rail-scroll -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:gap-5 sm:px-8 lg:-mx-0 lg:px-0"
        >
          {children}
        </div>
      </div>
    </section>
  );
}
