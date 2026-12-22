import type { NormalizedPerson, TmdbImageConfig } from '../types/tmdb';
import { MediaArtwork } from './MediaArtwork';

interface PersonCardProps {
  person: NormalizedPerson;
  imageConfig?: TmdbImageConfig | null;
}

export function PersonCard({ person, imageConfig }: PersonCardProps) {
  return (
    <article className="flex flex-col">
      <div className="aspect-[2/3] w-full overflow-hidden rounded-[2px] border border-[#F2F0EA]/[0.07] bg-[#111318]">
        <MediaArtwork
          path={person.profilePath}
          alt={person.name}
          variant="profile"
          imageConfig={imageConfig}
        />
      </div>
      <h3 className="mt-3 truncate text-[14px] font-medium text-[#F2F0EA]">{person.name}</h3>
      <p className="mt-0.5 truncate text-[11px] text-[#A1A2A6]">{person.knownForDepartment}</p>
      {person.knownForTitles.length > 0 && (
        <p className="mt-1 truncate text-[11px] text-[#A1A2A6]/70">
          {person.knownForTitles.join(', ')}
        </p>
      )}
    </article>
  );
}
