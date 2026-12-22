interface LoadingStateProps {
  count?: number;
}

export function LoadingState({ count = 10 }: LoadingStateProps) {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5"
      role="status"
      aria-label="Loading catalog"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex flex-col">
          <div className="skeleton-matte aspect-[2/3] w-full rounded-[2px] border border-[#F2F0EA]/[0.06]" />
          <div className="skeleton-matte mt-3 h-4 w-3/4 rounded-[1px]" />
          <div className="skeleton-matte mt-1.5 h-3 w-1/4 rounded-[1px]" />
        </div>
      ))}
    </div>
  );
}
