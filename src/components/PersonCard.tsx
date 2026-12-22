import type { NormalizedPerson, TmdbImageConfig } from '../types/tmdb';
import { MediaArtwork } from './MediaArtwork';

interface PersonCardProps {
  person: NormalizedPerson;
  imageConfig?: TmdbImageConfig | null;
  onSelect?: (personId: number) => void;
}

export function PersonCard({ person, imageConfig, onSelect }: PersonCardProps) {
  return (
    <article className="group relative flex flex-col">
      <button
        type="button"
        onClick={() => onSelect?.(person.id)}
        disabled={!onSelect}
        className="flex w-full flex-col text-left focus-visible:outline-offset-2 disabled:cursor-default"
        aria-label={`View profile for ${person.name}`}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[2px] border border-[#F2F0EA]/[0.07] bg-[#111318] transition-colors duration-300 group-hover:border-[#C5A36A]/45">
          <MediaArtwork
            path={person.profilePath}
            alt={person.name}
            variant="profile"
            imageConfig={imageConfig}
            className="transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />

          {onSelect && (
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#090A0D]/90 via-[#090A0D]/20 to-transparent p-3.5 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#C5A36A]">
                View Profile
              </span>
            </div>
          )}
        </div>
        <h3 className="mt-3 w-full truncate text-[14px] font-medium leading-[1.35] text-[#F2F0EA] transition-colors group-hover:text-[#C5A36A]">
          {person.name}
        </h3>
        <p className="mt-0.5 w-full truncate text-[11px] text-[#A1A2A6]">
          {person.knownForDepartment}
        </p>
        {person.knownForTitles.length > 0 && (
          <p className="mt-1 w-full truncate text-[11px] text-[#A1A2A6]/70">
            {person.knownForTitles.join(', ')}
          </p>
        )}
      </button>
    </article>
  );
}
