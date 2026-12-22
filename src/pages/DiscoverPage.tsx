import { ApiStatusBanner } from '../components/ApiStatusBanner';
import { ContentRail } from '../components/ContentRail';
import { Hero } from '../components/Hero';
import { MovieCard } from '../components/MovieCard';
import type {
  ApiErrorPayload,
  CatalogCardItem,
  HomeFeedPayload,
  PageId,
  TmdbImageConfig,
} from '../types/tmdb';

interface DiscoverPageProps {
  feed: HomeFeedPayload | null;
  loading: boolean;
  error: ApiErrorPayload | null;
  imageConfig?: TmdbImageConfig | null;
  watchlistKeys: Set<string>;
  heroIndex: number;
  onChangeHeroIndex: (index: number) => void;
  onExploreDetails: (item: CatalogCardItem) => void;
  onFindWhereToWatch: (item: CatalogCardItem) => void;
  onToggleWatchlist: (item: CatalogCardItem) => void;
  onNavigate: (page: PageId) => void;
  onRetry: () => void;
}

function RailSkeletons() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="w-[168px] shrink-0 sm:w-[192px] lg:w-[208px]">
          <div className="skeleton-matte aspect-[2/3] w-full rounded-[2px] border border-[#F2F0EA]/[0.06]" />
          <div className="skeleton-matte mt-3 h-4 w-3/4" />
          <div className="skeleton-matte mt-1.5 h-3 w-1/3" />
        </div>
      ))}
    </>
  );
}

export function DiscoverPage({
  feed,
  loading,
  error,
  imageConfig,
  watchlistKeys,
  heroIndex,
  onChangeHeroIndex,
  onExploreDetails,
  onFindWhereToWatch,
  onToggleWatchlist,
  onNavigate,
  onRetry,
}: DiscoverPageProps) {
  if (error && !feed) {
    return (
      <div className="mx-auto min-h-[76vh] max-w-[1440px] px-5 pb-16 pt-32 sm:px-8 lg:px-12 lg:pt-40">
        <ApiStatusBanner error={error} onRetry={onRetry} />
      </div>
    );
  }

  const renderPosterItem = (item: CatalogCardItem) => (
    <MovieCard
      key={item.key}
      item={item}
      saved={watchlistKeys.has(item.key)}
      imageConfig={imageConfig}
      onSelect={onExploreDetails}
      onToggleWatchlist={onToggleWatchlist}
      className="w-[168px] shrink-0 snap-start sm:w-[192px] lg:w-[208px]"
    />
  );

  const sections = feed?.sections;

  return (
    <div className="bg-[#090A0D]">
      <Hero
        items={feed?.hero ?? []}
        activeIndex={heroIndex}
        imageConfig={imageConfig}
        loading={loading && !feed}
        onSelectIndex={onChangeHeroIndex}
        onExploreDetails={onExploreDetails}
        onFindWhereToWatch={onFindWhereToWatch}
      />

      <div className="pt-4 sm:pt-8">
        <ContentRail
          id="rail-trending"
          eyebrow="This Week"
          title="Trending This Week"
          actionLabel="Search All"
          onAction={() => onNavigate('search')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.trending ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-popular-movies"
          eyebrow="Cinema"
          title="Popular Movies"
          actionLabel="All Movies"
          onAction={() => onNavigate('movies')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.popularMovies ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-popular-tv"
          eyebrow="Television"
          title="Popular TV Series"
          actionLabel="All Series"
          onAction={() => onNavigate('series')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.popularTv ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-now-playing"
          eyebrow="In Theaters"
          title="Now Playing"
          actionLabel="Movies"
          onAction={() => onNavigate('movies')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.nowPlaying ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-upcoming"
          eyebrow="Coming Soon"
          title="Upcoming Movies"
          actionLabel="Movies"
          onAction={() => onNavigate('movies')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.upcoming ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-top-rated"
          eyebrow="Acclaimed"
          title="Top Rated Movies"
          actionLabel="Movies"
          onAction={() => onNavigate('movies')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.topRated ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-anime-movies"
          eyebrow="Theatrical Animation"
          title="Popular Anime Films"
          actionLabel="All Anime"
          onAction={() => onNavigate('anime')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.popularAnimeMovies ?? []).map(renderPosterItem)}
        </ContentRail>

        <ContentRail
          id="rail-anime-series"
          eyebrow="Animated Series"
          title="Popular Anime Series"
          actionLabel="All Anime"
          onAction={() => onNavigate('anime')}
        >
          {loading && !sections
            ? <RailSkeletons />
            : (sections?.popularAnimeSeries ?? []).map(renderPosterItem)}
        </ContentRail>
      </div>
    </div>
  );
}
