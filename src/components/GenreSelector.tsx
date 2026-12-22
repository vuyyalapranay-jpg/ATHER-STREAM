export interface GenreFilterOption {
  id: number | 'all';
  label: string;
}

interface GenreSelectorProps {
  options: GenreFilterOption[];
  selectedId: number | 'all';
  onSelect: (genreId: number | 'all') => void;
}

export function GenreSelector({ options, selectedId, onSelect }: GenreSelectorProps) {
  return (
    <div
      className="rail-scroll flex items-center gap-6 overflow-x-auto border-b border-[#F2F0EA]/10"
      role="tablist"
      aria-label="Filter by genre"
    >
      {options.map((opt) => {
        const active = selectedId === opt.id;
        return (
          <button
            key={String(opt.id)}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(opt.id)}
            className={`relative shrink-0 whitespace-nowrap pb-3 text-[12px] tracking-[0.08em] uppercase transition-colors ${
              active
                ? 'font-medium text-[#C5A36A]'
                : 'font-normal text-[#A1A2A6] hover:text-[#F2F0EA]'
            }`}
          >
            {opt.label}
            {active && (
              <span
                className="absolute inset-x-0 bottom-[-1px] h-[1px] bg-[#C5A36A]"
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
